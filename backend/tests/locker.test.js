const fs = require("fs");
const path = require("path");
const { getPool } = require("../src/config/db");
const {
  LOCKER_STORAGE_DIR,
  deleteEncryptedFile
} = require("../src/utils/lockerStorage");
const { resetRateLimiters } = require("../src/middlewares/rateLimitMiddleware");
const { clearSentMails, getLastSentMail } = require("../src/utils/mailer");
const {
  app,
  clearRbacTables,
  closeTestDb,
  createAuthedAgent,
  grantUserPermissions,
  initTestDb,
  request
} = require("./testHelper");

function binaryParser(res, cb) {
  const chunks = [];
  res.on("data", (chunk) => chunks.push(chunk));
  res.on("end", () => cb(null, Buffer.concat(chunks)));
}

async function clearLockerData() {
  const pool = getPool();
  const [rows] = await pool.query(
    "SELECT storage_filename FROM locker_documents"
  );
  for (const row of rows) {
    await deleteEncryptedFile(row.storage_filename);
  }
  await pool.query("DELETE FROM locker_audit_logs");
  await pool.query("DELETE FROM locker_documents");
}

describe("DigiLocker Module (/api/locker)", () => {
  let adminAgent;
  let employeeAgent;
  let hrAgent;

  beforeAll(async () => {
    await initTestDb();
    await clearRbacTables();
    await grantUserPermissions(
      "admin",
      [{ action: "manage", subject: "Locker" }],
      "locker_admin_test"
    );
    await grantUserPermissions(
      "employee",
      [
        { action: "read", subject: "Locker" },
        { action: "create", subject: "Locker" },
        { action: "update", subject: "Locker" },
        { action: "delete", subject: "Locker" }
      ],
      "locker_employee_test"
    );
    adminAgent = await createAuthedAgent("admin");
    employeeAgent = await createAuthedAgent("employee");
    hrAgent = await createAuthedAgent("hr");
  });

  beforeEach(async () => {
    resetRateLimiters();
    await clearLockerData();
  });

  afterAll(async () => {
    await clearLockerData();
    await clearRbacTables();
    await closeTestDb();
  });

  it("blocks users without CASL Locker permissions (403)", async () => {
    expect((await hrAgent.get("/api/locker/documents")).status).toBe(403);
    expect((await hrAgent.post("/api/locker/documents")).status).toBe(403);
    expect((await hrAgent.get("/api/locker/audit/verify")).status).toBe(403);
  });

  it("requires authentication for locker routes", async () => {
    expect((await request(app).get("/api/locker/documents")).status).toBe(401);
    expect((await request(app).get("/api/locker/audit/verify")).status).toBe(
      401
    );
  });

  it("encrypts on disk, hides crypto fields, blocks /uploads access, and decrypts only with right password", async () => {
    const secretText = "TEST AADHAAR: 9999-8888-7777";
    const password = "VaultPassword@123";

    const uploadRes = await adminAgent
      .post("/api/locker/documents")
      .field("title", "Test Aadhaar Card")
      .field("password", password)
      .field("passwordHint", "My vault pass")
      .attach("document", Buffer.from(secretText), {
        filename: "sample-aadhaar.txt",
        contentType: "text/plain"
      });

    expect(uploadRes.status).toBe(201);
    const doc = uploadRes.body.document;
    expect(doc.title).toBe("Test Aadhaar Card");
    expect(doc.category).toBeUndefined();

    // Must never leak internal storage or crypto metadata
    expect(doc.storageFilename).toBeUndefined();
    expect(doc.kdfSalt).toBeUndefined();
    expect(doc.iv).toBeUndefined();
    expect(doc.authTag).toBeUndefined();

    // Check file on disk is encrypted (does not contain plaintext)
    const [dbRows] = await getPool().query(
      "SELECT storage_filename FROM locker_documents WHERE id = ?",
      [Number(doc.id)]
    );
    const storageFilename = dbRows[0].storage_filename;
    const diskPath = path.join(LOCKER_STORAGE_DIR, storageFilename);
    expect(fs.existsSync(diskPath)).toBe(true);
    const diskBytes = fs.readFileSync(diskPath);
    expect(diskBytes.toString("utf8")).not.toContain(secretText);

    // Must NOT be served publicly via /uploads
    const staticRes = await request(app).get(`/uploads/${storageFilename}`);
    expect(staticRes.status).toBe(404);

    // Wrong password -> 401
    const wrongRes = await adminAgent
      .post(`/api/locker/documents/${doc.id}/unlock`)
      .send({ password: "WrongPassword123" });
    expect(wrongRes.status).toBe(401);

    // Right password -> exact plaintext bytes + no-store header
    const rightRes = await adminAgent
      .post(`/api/locker/documents/${doc.id}/unlock`)
      .send({ password })
      .buffer(true)
      .parse(binaryParser);

    expect(rightRes.status).toBe(200);
    expect(rightRes.body.toString("utf8")).toBe(secretText);
    expect(rightRes.headers["cache-control"]).toContain("no-store");
    expect(rightRes.headers["x-content-type-options"]).toBe("nosniff");

    // Tamper 1 bit of encrypted file -> GCM rejects decryption
    const tampered = Buffer.from(diskBytes);
    tampered[0] = tampered[0] ^ 1;
    fs.writeFileSync(diskPath, tampered);

    const tamperRes = await adminAgent
      .post(`/api/locker/documents/${doc.id}/unlock`)
      .send({ password });
    expect(tamperRes.status).toBe(401);
  });

  it("rotates password with a new .enc file and deletes the old one", async () => {
    const secretText = "CONFIDENTIAL PAN: ABCDE1234F";
    const uploadRes = await adminAgent
      .post("/api/locker/documents")
      .field("title", "PAN Card")
      .field("password", "OldPassword@123")
      .attach("document", Buffer.from(secretText), {
        filename: "pan.txt",
        contentType: "text/plain"
      });
    const docId = uploadRes.body.document.id;

    const [beforeRows] = await getPool().query(
      "SELECT storage_filename FROM locker_documents WHERE id = ?",
      [Number(docId)]
    );
    const oldFile = beforeRows[0].storage_filename;

    const changeRes = await adminAgent
      .post(`/api/locker/documents/${docId}/change-password`)
      .send({
        currentPassword: "OldPassword@123",
        newPassword: "NewPassword@456"
      });
    expect(changeRes.status).toBe(200);

    const [afterRows] = await getPool().query(
      "SELECT storage_filename FROM locker_documents WHERE id = ?",
      [Number(docId)]
    );
    const newFile = afterRows[0].storage_filename;
    expect(newFile).not.toBe(oldFile);
    expect(fs.existsSync(path.join(LOCKER_STORAGE_DIR, oldFile))).toBe(false);
    expect(fs.existsSync(path.join(LOCKER_STORAGE_DIR, newFile))).toBe(true);

    // Old password fails, new password succeeds
    expect(
      (
        await adminAgent
          .post(`/api/locker/documents/${docId}/unlock`)
          .send({ password: "OldPassword@123" })
      ).status
    ).toBe(401);

    const unlockNew = await adminAgent
      .post(`/api/locker/documents/${docId}/unlock`)
      .send({ password: "NewPassword@456" })
      .buffer(true)
      .parse(binaryParser);
    expect(unlockNew.status).toBe(200);
    expect(unlockNew.body.toString("utf8")).toBe(secretText);
  });

  it("enforces role/owner access control", async () => {
    const uploadRes = await adminAgent
      .post("/api/locker/documents")
      .field("title", "Admin Only Doc")
      .field("password", "AdminDocPass@123")
      .attach("document", Buffer.from("Admin secret"), {
        filename: "admin.txt",
        contentType: "text/plain"
      });
    const docId = uploadRes.body.document.id;

    // Employee cannot see admin's doc in list
    const empList = await employeeAgent.get("/api/locker/documents");
    expect(empList.status).toBe(200);
    expect(empList.body.documents).toHaveLength(0);

    // Employee cannot unlock or delete admin's doc
    expect(
      (
        await employeeAgent
          .post(`/api/locker/documents/${docId}/unlock`)
          .send({ password: "AdminDocPass@123" })
      ).status
    ).toBe(403);
    expect(
      (
        await employeeAgent
          .delete(`/api/locker/documents/${docId}`)
          .send({ password: "AdminDocPass@123" })
      ).status
    ).toBe(403);

    // Employee cannot run audit verification
    expect((await employeeAgent.get("/api/locker/audit/verify")).status).toBe(
      403
    );
  });

  it("verifies hash-chained audit logs, catches MySQL tampering, and keeps chain intact after delete", async () => {
    const uploadRes = await adminAgent
      .post("/api/locker/documents")
      .field("title", "Audit Chain Doc")
      .field("password", "ChainPass@123")
      .attach("document", Buffer.from("Contract content"), {
        filename: "contract.txt",
        contentType: "text/plain"
      });
    const docId = uploadRes.body.document.id;

    const [fileRows] = await getPool().query(
      "SELECT storage_filename FROM locker_documents WHERE id = ?",
      [Number(docId)]
    );
    const diskPath = path.join(
      LOCKER_STORAGE_DIR,
      fileRows[0].storage_filename
    );

    await adminAgent
      .post(`/api/locker/documents/${docId}/unlock`)
      .send({ password: "WrongPassword" });
    await adminAgent
      .post(`/api/locker/documents/${docId}/unlock`)
      .send({ password: "ChainPass@123" });

    // Delete without password -> 400
    const delMissingPass = await adminAgent.delete(
      `/api/locker/documents/${docId}`
    );
    expect(delMissingPass.status).toBe(400);
    expect(fs.existsSync(diskPath)).toBe(true);

    // Delete with wrong password -> 401 and file stays intact
    const delWrongPass = await adminAgent
      .delete(`/api/locker/documents/${docId}`)
      .send({ password: "WrongDeletePass" });
    expect(delWrongPass.status).toBe(401);
    expect(fs.existsSync(diskPath)).toBe(true);

    // Delete with right password -> file removed, audit history preserved, chain still valid
    const delRes = await adminAgent
      .delete(`/api/locker/documents/${docId}`)
      .send({ password: "ChainPass@123" });
    expect(delRes.status).toBe(200);
    expect(fs.existsSync(diskPath)).toBe(false);

    const verifyOk = await adminAgent.get("/api/locker/audit/verify");
    expect(verifyOk.status).toBe(200);
    expect(verifyOk.body.verification).toEqual({
      valid: true,
      total: 5,
      brokenAtId: null,
      reason: null
    });

    // Secretly tamper with an audit row directly in MySQL
    const [logs] = await getPool().query(
      "SELECT id FROM locker_audit_logs ORDER BY id ASC LIMIT 1"
    );
    const targetId = logs[0].id;
    await getPool().query(
      "UPDATE locker_audit_logs SET action = 'HACKED' WHERE id = ?",
      [targetId]
    );

    const verifyBroken = await adminAgent.get("/api/locker/audit/verify");
    expect(verifyBroken.status).toBe(200);
    expect(verifyBroken.body.verification.valid).toBe(false);
    expect(Number(verifyBroken.body.verification.brokenAtId)).toBe(
      Number(targetId)
    );
  });

  it("supports backend pagination, search, and vault stats on GET /api/locker/documents", async () => {
    await adminAgent
      .post("/api/locker/documents")
      .field("title", "Alpha Passport")
      .field("password", "AlphaPass@123")
      .attach("document", Buffer.from("Alpha content"), {
        filename: "alpha.txt",
        contentType: "text/plain"
      });
    await adminAgent
      .post("/api/locker/documents")
      .field("title", "Beta Offer Letter")
      .field("password", "BetaPass@123")
      .attach("document", Buffer.from("Beta longer content"), {
        filename: "beta-offer.txt",
        contentType: "text/plain"
      });

    const page2 = await adminAgent.get("/api/locker/documents?page=2&limit=1");
    expect(page2.status).toBe(200);
    expect(page2.body.documents.map((d) => d.title)).toEqual([
      "Alpha Passport"
    ]);
    expect(page2.body.pagination).toEqual({
      total: 2,
      page: 2,
      limit: 1,
      totalPages: 2
    });
    expect(page2.body.stats).toEqual({
      total: 2,
      totalBytes:
        Buffer.from("Alpha content").length +
        Buffer.from("Beta longer content").length
    });

    const searched = await adminAgent.get(
      "/api/locker/documents?search=beta-offer&page=1&limit=10"
    );
    expect(searched.status).toBe(200);
    expect(searched.body.documents.map((d) => d.title)).toEqual([
      "Beta Offer Letter"
    ]);
    expect(searched.body.pagination.total).toBe(1);
    expect(searched.body.stats.total).toBe(2);
  });

  it("rejects spoofed file content whose magic bytes do not match declared MIME type", async () => {
    const spoofedPdf = await adminAgent
      .post("/api/locker/documents")
      .field("title", "Fake PDF")
      .field("password", "SafePass@123")
      .attach("document", Buffer.from("<script>alert(1)</script>"), {
        filename: "fake.pdf",
        contentType: "application/pdf"
      });

    expect(spoofedPdf.status).toBe(400);
    expect(spoofedPdf.body.message).toMatch(/does not match/i);

    const realPdf = await adminAgent
      .post("/api/locker/documents")
      .field("title", "Real PDF")
      .field("password", "SafePass@123")
      .attach("document", Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n"), {
        filename: "real.pdf",
        contentType: "application/pdf"
      });

    expect(realPdf.status).toBe(201);
  });

  it("enforces 5 wrong attempts -> 5 min cooldown -> 5 more wrong attempts -> fake corrupted message while file stays intact", async () => {
    const secretText = "INTACT SECRET DOCUMENT 12345";
    const rightPassword = "CorrectPassword@123";

    const uploadRes = await adminAgent
      .post("/api/locker/documents")
      .field("title", "Lockout Test Doc")
      .field("password", rightPassword)
      .attach("document", Buffer.from(secretText), {
        filename: "lockout.txt",
        contentType: "text/plain"
      });
    expect(uploadRes.status).toBe(201);
    const docId = Number(uploadRes.body.document.id);

    const [[beforeMeta]] = await getPool().query(
      "SELECT storage_filename FROM locker_documents WHERE id = ?",
      [docId]
    );
    const diskPath = path.join(LOCKER_STORAGE_DIR, beforeMeta.storage_filename);
    const originalCipherBytes = fs.readFileSync(diskPath);

    // Stage 1: wrong attempts 1..4 -> 401 with remaining count
    for (let i = 1; i <= 4; i += 1) {
      const res = await adminAgent
        .post(`/api/locker/documents/${docId}/unlock`)
        .send({ password: `Wrong-${i}` });
      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(
        new RegExp(`${5 - i} attempt.*remaining`, "i")
      );
    }

    // Attempt 5 -> 5 minute cooldown (429)
    const fifth = await adminAgent
      .post(`/api/locker/documents/${docId}/unlock`)
      .send({ password: "Wrong-5" });
    expect(fifth.status).toBe(429);
    expect(fifth.body.message).toMatch(/try again after 5 minutes/i);

    // Blocked during cooldown even with the right password
    const duringLock = await adminAgent
      .post(`/api/locker/documents/${docId}/unlock`)
      .send({ password: rightPassword });
    expect(duringLock.status).toBe(429);
    expect(duringLock.body.message).toMatch(/try again after/i);

    // Simulate 5-minute cooldown expiring
    await getPool().query(
      "UPDATE locker_documents SET locked_until = DATE_SUB(NOW(), INTERVAL 1 SECOND) WHERE id = ?",
      [docId]
    );

    // Stage 2: wrong attempts 6..9 -> 401 with remaining count
    for (let i = 6; i <= 9; i += 1) {
      const res = await adminAgent
        .post(`/api/locker/documents/${docId}/unlock`)
        .send({ password: `Wrong-${i}` });
      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(
        new RegExp(`${10 - i} attempt.*remaining`, "i")
      );
    }

    // Attempt 10 -> fake corrupted message (422)
    const tenth = await adminAgent
      .post(`/api/locker/documents/${docId}/unlock`)
      .send({ password: "Wrong-10" });
    expect(tenth.status).toBe(422);
    expect(tenth.body.message).toMatch(/corrupted/i);

    // Subsequent attempts still show fake corrupted message (even right password)
    const afterCorrupt = await adminAgent
      .post(`/api/locker/documents/${docId}/unlock`)
      .send({ password: rightPassword });
    expect(afterCorrupt.status).toBe(422);
    expect(afterCorrupt.body.message).toMatch(/corrupted/i);

    // Real encrypted file on disk is 100% intact and untouched
    expect(fs.existsSync(diskPath)).toBe(true);
    expect(fs.readFileSync(diskPath).equals(originalCipherBytes)).toBe(true);

    // Verify success resets attempts on a fresh document
    const resetDocRes = await adminAgent
      .post("/api/locker/documents")
      .field("title", "Reset Lockout Doc")
      .field("password", rightPassword)
      .attach("document", Buffer.from(secretText), {
        filename: "reset.txt",
        contentType: "text/plain"
      });
    const resetDocId = Number(resetDocRes.body.document.id);
    await adminAgent
      .post(`/api/locker/documents/${resetDocId}/unlock`)
      .send({ password: "Wrong" });
    const okRes = await adminAgent
      .post(`/api/locker/documents/${resetDocId}/unlock`)
      .send({ password: rightPassword })
      .buffer(true)
      .parse(binaryParser);
    expect(okRes.status).toBe(200);
    const [[resetState]] = await getPool().query(
      "SELECT failed_attempts, lockout_stage, locked_until FROM locker_documents WHERE id = ?",
      [resetDocId]
    );
    expect(resetState.failed_attempts).toBe(0);
    expect(resetState.lockout_stage).toBe(0);
    expect(resetState.locked_until).toBeNull();
  });

  it("verifies email via OTP on upload, requires OTP on change-password, and emails working recovery password on stage-2 lockout", async () => {
    clearSentMails();
    const ownerEmail = "owner.vault@shayonaglass.com";
    const secretText = "EMAIL RECOVERY TEST SECRET";
    const initialPass = "VaultInit@123";
    const changedPass = "VaultChanged@456";

    // 1. Send & verify upload email OTP
    const sendUploadOtp = await adminAgent
      .post("/api/locker/email/send-otp")
      .send({ email: ownerEmail });
    expect(sendUploadOtp.status).toBe(200);
    const uploadOtp = getLastSentMail(ownerEmail).meta.otp;
    expect(uploadOtp).toMatch(/^[A-Z0-9]{6}$/);
    expect(uploadOtp).toMatch(/[A-Z]/);
    expect(uploadOtp).toMatch(/[0-9]/);

    // Wrong OTP rejected
    const badOtp = await adminAgent
      .post("/api/locker/email/verify-otp")
      .send({
        email: ownerEmail,
        otp: "000000" === uploadOtp ? "111111" : "000000"
      });
    expect(badOtp.status).toBe(400);

    // Valid OTP returns signed verification token
    const goodOtp = await adminAgent
      .post("/api/locker/email/verify-otp")
      .send({ email: ownerEmail, otp: uploadOtp });
    expect(goodOtp.status).toBe(200);
    const verificationToken = goodOtp.body.emailVerificationToken;

    // Upload document with verified email
    const uploadRes = await adminAgent
      .post("/api/locker/documents")
      .field("title", "Email Protected Doc")
      .field("ownerEmail", ownerEmail)
      .field("emailVerificationToken", verificationToken)
      .field("password", initialPass)
      .attach("document", Buffer.from(secretText), {
        filename: "protected.txt",
        contentType: "text/plain"
      });
    expect(uploadRes.status).toBe(201);
    const docId = Number(uploadRes.body.document.id);
    expect(uploadRes.body.document.emailVerified).toBe(true);
    expect(uploadRes.body.document.ownerEmailMasked).toBe(
      "o***t@shayonaglass.com"
    );
    expect(uploadRes.body.document.ownerEmail).toBeUndefined();
    expect(uploadRes.body.document.recoverySecretEnc).toBeUndefined();

    // 2. Change password requires email OTP
    const noOtpChange = await adminAgent
      .post(`/api/locker/documents/${docId}/change-password`)
      .send({ currentPassword: initialPass, newPassword: changedPass });
    expect(noOtpChange.status).toBe(400);

    const sendChangeOtp = await adminAgent.post(
      `/api/locker/documents/${docId}/change-password/send-otp`
    );
    expect(sendChangeOtp.status).toBe(200);
    const changeOtp = getLastSentMail(ownerEmail).meta.otp;

    const okChange = await adminAgent
      .post(`/api/locker/documents/${docId}/change-password`)
      .send({
        currentPassword: initialPass,
        newPassword: changedPass,
        otp: changeOtp
      });
    expect(okChange.status).toBe(200);

    // 3. Exhaust 5 + 5 wrong attempts -> stage 2 emails fresh recovery password
    for (let i = 1; i <= 5; i += 1) {
      await adminAgent
        .post(`/api/locker/documents/${docId}/unlock`)
        .send({ password: `Bad-${i}` });
    }
    await getPool().query(
      "UPDATE locker_documents SET locked_until = DATE_SUB(NOW(), INTERVAL 1 SECOND) WHERE id = ?",
      [docId]
    );
    let tenthRes;
    for (let i = 6; i <= 10; i += 1) {
      tenthRes = await adminAgent
        .post(`/api/locker/documents/${docId}/unlock`)
        .send({ password: `Bad-${i}` });
    }
    expect(tenthRes.status).toBe(422);
    expect(tenthRes.body.message).toMatch(/recovery password has been sent/i);

    const recoveryMail = getLastSentMail(ownerEmail);
    const recoveryPassword = recoveryMail.meta.recoveryPassword;
    expect(recoveryPassword).toBeTruthy();

    // Old password still shows corrupted message
    const oldPassAttempt = await adminAgent
      .post(`/api/locker/documents/${docId}/unlock`)
      .send({ password: changedPass });
    expect(oldPassAttempt.status).toBe(422);
    expect(oldPassAttempt.body.message).toMatch(/corrupted/i);

    // Emailed recovery password opens exact original file and clears lockout!
    const recoveryUnlock = await adminAgent
      .post(`/api/locker/documents/${docId}/unlock`)
      .send({ password: recoveryPassword })
      .buffer(true)
      .parse(binaryParser);
    expect(recoveryUnlock.status).toBe(200);
    expect(recoveryUnlock.body.toString("utf8")).toBe(secretText);

    const [[afterRecovery]] = await getPool().query(
      "SELECT failed_attempts, lockout_stage, locked_until, recovery_code_hash FROM locker_documents WHERE id = ?",
      [docId]
    );
    expect(afterRecovery.failed_attempts).toBe(0);
    expect(afterRecovery.lockout_stage).toBe(0);
    expect(afterRecovery.locked_until).toBeNull();
    expect(afterRecovery.recovery_code_hash).toBeNull();
  });

  it("rejects weak passwords on upload (short, missing upper/digit/symbol, spaces, repeated chars)", async () => {
    const weakPasswords = [
      "Short@1",
      "alllowercase@123",
      "ALLUPPERCASE@123",
      "NoDigitsHere!@#",
      "NoSymbolsHere123",
      "Has Space@12345",
      "AaaaRepeat@1234"
    ];

    for (const badPassword of weakPasswords) {
      const res = await adminAgent
        .post("/api/locker/documents")
        .field("title", "Weak Pass Doc")
        .field("password", badPassword)
        .attach("document", Buffer.from("secret"), {
          filename: "weak.txt",
          contentType: "text/plain"
        });
      expect(res.status).toBe(400);
    }
  });
});
