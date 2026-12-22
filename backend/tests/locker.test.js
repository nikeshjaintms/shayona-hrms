const fs = require("fs");
const path = require("path");
const { getPool } = require("../src/config/db");
const {
  LOCKER_STORAGE_DIR,
  deleteEncryptedFile
} = require("../src/utils/lockerStorage");
const { resetRateLimiters } = require("../src/middlewares/rateLimitMiddleware");
const {
  app,
  closeTestDb,
  createAuthedAgent,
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

  beforeAll(async () => {
    await initTestDb();
    adminAgent = await createAuthedAgent("admin");
    employeeAgent = await createAuthedAgent("employee");
  });

  beforeEach(async () => {
    resetRateLimiters();
    await clearLockerData();
  });

  afterAll(async () => {
    await clearLockerData();
    await closeTestDb();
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
});
