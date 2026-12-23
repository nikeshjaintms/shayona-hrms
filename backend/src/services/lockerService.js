const EmployeeModel = require("../models/EmployeeModel");
const LockerDocumentModel = require("../models/LockerDocumentModel");
const LockerAuditLogModel = require("../models/LockerAuditLogModel");
const { AppError } = require("../utils/AppError");
const { buildPaginationMeta } = require("../utils/pagination");
const { encryptBuffer, decryptBuffer } = require("../utils/documentCrypto");
const {
  generateStorageFilename,
  writeEncryptedFile,
  readEncryptedFile,
  deleteEncryptedFile
} = require("../utils/lockerStorage");
const { verifyAuditChain } = require("../utils/auditHashChain");
const { sendLockerRecoveryPasswordEmail } = require("../utils/mailer");
const {
  generateRecoveryPassword,
  hashSecret,
  timingSafeEqualHex,
  unwrapRecoveryPassword,
  wrapRecoveryPassword
} = require("../utils/recoveryCrypto");
const lockerOtpService = require("./lockerOtpService");

const PRIVILEGED_ROLES = new Set(["admin", "hr"]);
const MAX_ATTEMPTS_PER_STAGE = 5;
const LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutes
const FAKE_CORRUPTED_MESSAGE = "This file is corrupted and cannot be opened.";

function formatRemainingWait(ms) {
  const totalSeconds = Math.max(1, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes > 0 && seconds > 0) {
    return `${minutes} minute${minutes === 1 ? "" : "s"} ${seconds} second${seconds === 1 ? "" : "s"}`;
  }
  if (minutes > 0) {
    return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  }
  return `${seconds} second${seconds === 1 ? "" : "s"}`;
}

function assertDocumentNotLocked(doc) {
  const stage = Number(doc.lockoutStage || 0);
  if (stage >= 2) {
    throw new AppError(FAKE_CORRUPTED_MESSAGE, 422);
  }

  if (doc.lockedUntil) {
    const lockedUntilMs = new Date(doc.lockedUntil).getTime();
    const remainingMs = lockedUntilMs - Date.now();
    if (remainingMs > 0) {
      throw new AppError(
        `Too many incorrect attempts. Please try again after ${formatRemainingWait(remainingMs)}.`,
        429
      );
    }
  }
}

async function recordFailedPasswordAttempt({ doc, auditCtx, context = null }) {
  const currentAttempts = Number(doc.failedAttempts || 0);
  const currentStage = Number(doc.lockoutStage || 0);
  const nextAttempts = currentAttempts + 1;

  const details = context
    ? { context, attempt: nextAttempts }
    : { attempt: nextAttempts };
  await LockerAuditLogModel.appendLog({
    documentId: doc.id,
    documentTitleSnapshot: doc.title,
    ...auditCtx,
    action: "FAILED_UNLOCK",
    details
  });

  if (currentStage === 0 && nextAttempts >= MAX_ATTEMPTS_PER_STAGE) {
    const lockedUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
    await LockerDocumentModel.update(doc.id, {
      failed_attempts: nextAttempts,
      lockout_stage: 1,
      locked_until: lockedUntil
    });
    return new AppError(
      "Too many incorrect attempts. Please try again after 5 minutes.",
      429
    );
  }

  if (currentStage >= 1 && nextAttempts >= MAX_ATTEMPTS_PER_STAGE * 2) {
    // If document has a verified email + wrapped recovery secret, rotate to a fresh recovery password and email it
    if (doc.ownerEmail && doc.recoverySecretEnc) {
      const oldPassword = unwrapRecoveryPassword(doc.recoverySecretEnc);
      if (oldPassword) {
        try {
          const oldCiphertext = await readEncryptedFile(doc.storageFilename);
          const plainBuffer = await decryptBuffer(
            oldCiphertext,
            oldPassword,
            doc
          );
          const recoveryPassword = generateRecoveryPassword();
          const newEncrypted = await encryptBuffer(
            plainBuffer,
            recoveryPassword
          );
          plainBuffer.fill(0);

          const newStorageFilename = generateStorageFilename();
          await writeEncryptedFile(newStorageFilename, newEncrypted.ciphertext);
          const oldStorageFilename = doc.storageFilename;

          try {
            await LockerDocumentModel.update(doc.id, {
              storage_filename: newStorageFilename,
              encryption_alg: newEncrypted.encryptionAlg,
              kdf_alg: newEncrypted.kdfAlg,
              kdf_salt: newEncrypted.kdfSalt,
              kdf_params: JSON.stringify(newEncrypted.kdfParams),
              iv: newEncrypted.iv,
              auth_tag: newEncrypted.authTag,
              plaintext_sha256: newEncrypted.plaintextSha256,
              recovery_secret_enc: wrapRecoveryPassword(recoveryPassword),
              recovery_code_hash: hashSecret(recoveryPassword),
              failed_attempts: nextAttempts,
              lockout_stage: 2,
              locked_until: null
            });
          } catch (err) {
            await deleteEncryptedFile(newStorageFilename);
            throw err;
          }

          await deleteEncryptedFile(oldStorageFilename);

          await sendLockerRecoveryPasswordEmail({
            to: doc.ownerEmail,
            documentTitle: doc.title,
            recoveryPassword
          });

          await LockerAuditLogModel.appendLog({
            documentId: doc.id,
            documentTitleSnapshot: doc.title,
            ...auditCtx,
            action: "RECOVERY_EMAIL_SENT"
          });

          return new AppError(
            "This file is corrupted and cannot be opened. A recovery password has been sent to your verified email.",
            422
          );
        } catch {
          // Fall through to standard stage-2 decoy lockout if rotation fails
        }
      }
    }

    // Decoy state only — never modify or corrupt the real encrypted file on disk
    await LockerDocumentModel.update(doc.id, {
      failed_attempts: nextAttempts,
      lockout_stage: 2,
      locked_until: null
    });
    return new AppError(FAKE_CORRUPTED_MESSAGE, 422);
  }

  await LockerDocumentModel.update(doc.id, {
    failed_attempts: nextAttempts,
    locked_until: null
  });
  const stageLimit =
    currentStage === 0 ? MAX_ATTEMPTS_PER_STAGE : MAX_ATTEMPTS_PER_STAGE * 2;
  const remaining = Math.max(1, stageLimit - nextAttempts);
  return new AppError(
    `Incorrect password. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
    401
  );
}

async function resetPasswordLockout(docId) {
  await LockerDocumentModel.update(docId, {
    failed_attempts: 0,
    lockout_stage: 0,
    locked_until: null,
    recovery_code_hash: null
  });
}

function isPrivilegedUser(user) {
  return PRIVILEGED_ROLES.has(String(user?.role || "").toLowerCase());
}

function getAuditContext(req) {
  return {
    userId: req?.user?.id || null,
    ipAddress: req?.ip || req?.headers?.["x-forwarded-for"] || "",
    userAgent: req?.headers?.["user-agent"] || ""
  };
}

function sanitizeDownloadFilename(name) {
  return (
    String(name || "document")
      .replace(/[/\\?%*:|"<>]/g, "_")
      .replace(/[\r\n]+/g, "")
      .trim() || "document"
  );
}

async function getAuthorizedDocument(id, user) {
  const doc = await LockerDocumentModel.findById(id);
  if (!doc) {
    throw new AppError("Document not found", 404);
  }

  const isOwner = String(doc.ownerUserId) === String(user?.id);
  if (!isOwner && !isPrivilegedUser(user)) {
    throw new AppError(
      "You do not have permission to access this document",
      403
    );
  }

  return doc;
}

async function listDocuments({
  user,
  employeeId,
  search = "",
  limit = null,
  offset = 0,
  page = 1
}) {
  const where = {};

  if (!isPrivilegedUser(user)) {
    where.owner_user_id = Number(user.id);
  }
  if (employeeId && /^\d+$/.test(String(employeeId))) {
    where.employee_id = Number(employeeId);
  }

  const searchTerm = String(search || "").trim();
  const searchSpec = searchTerm
    ? { term: searchTerm, columns: ["title", "original_filename"] }
    : null;

  const [docs, filteredTotal, stats] = await Promise.all([
    LockerDocumentModel.findAll({
      where,
      search: searchSpec,
      orderBy: "id DESC",
      limit,
      offset
    }),
    LockerDocumentModel.count(where, null, searchSpec),
    LockerDocumentModel.getVaultStats(where)
  ]);

  return {
    documents: docs.map((doc) => LockerDocumentModel.toPublic(doc)),
    pagination: buildPaginationMeta(filteredTotal, { limit, page }),
    stats
  };
}

async function uploadDocument({ file, payload, req }) {
  if (!file || !file.buffer) {
    throw new AppError("Please select a document file to upload", 400);
  }

  let employeeId = null;
  if (payload.employeeId) {
    const empExists = await EmployeeModel.exists(Number(payload.employeeId));
    if (!empExists) {
      throw new AppError("Selected employee not found", 404);
    }
    employeeId = Number(payload.employeeId);
  }

  let ownerEmail = null;
  let emailVerifiedAt = null;
  if (payload.ownerEmail) {
    lockerOtpService.verifyUploadEmailToken({
      userId: req.user.id,
      email: payload.ownerEmail,
      token: payload.emailVerificationToken
    });
    ownerEmail = String(payload.ownerEmail).trim().toLowerCase();
    emailVerifiedAt = new Date();
  }

  // Encrypt plaintext buffer in memory — plaintext NEVER hits disk
  const encrypted = await encryptBuffer(file.buffer, payload.password);
  const recoverySecretEnc = ownerEmail
    ? wrapRecoveryPassword(payload.password)
    : null;
  const storageFilename = generateStorageFilename();

  await writeEncryptedFile(storageFilename, encrypted.ciphertext);

  let savedDoc;
  try {
    savedDoc = await LockerDocumentModel.create({
      employee_id: employeeId,
      owner_user_id: Number(req.user.id),
      title: payload.title,
      original_filename: sanitizeDownloadFilename(file.originalname),
      mime_type: file.mimetype,
      file_size_bytes: file.size,
      storage_filename: storageFilename,
      encryption_alg: encrypted.encryptionAlg,
      kdf_alg: encrypted.kdfAlg,
      kdf_salt: encrypted.kdfSalt,
      kdf_params: JSON.stringify(encrypted.kdfParams),
      iv: encrypted.iv,
      auth_tag: encrypted.authTag,
      plaintext_sha256: encrypted.plaintextSha256,
      password_hint: payload.passwordHint || "",
      owner_email: ownerEmail,
      email_verified_at: emailVerifiedAt,
      recovery_secret_enc: recoverySecretEnc,
      created_by: Number(req.user.id)
    });
  } catch (err) {
    // Rollback encrypted file if DB insert failed
    await deleteEncryptedFile(storageFilename);
    throw err;
  }

  const auditCtx = getAuditContext(req);
  await LockerAuditLogModel.appendLog({
    documentId: savedDoc.id,
    documentTitleSnapshot: savedDoc.title,
    ...auditCtx,
    action: "UPLOAD",
    details: { fileSizeBytes: file.size }
  });

  return LockerDocumentModel.toPublic(savedDoc);
}

async function updateDocumentMetadata({ id, payload, req }) {
  const doc = await getAuthorizedDocument(id, req.user);

  const updated = await LockerDocumentModel.update(doc.id, {
    title: payload.title,
    password_hint: payload.passwordHint || ""
  });

  const auditCtx = getAuditContext(req);
  await LockerAuditLogModel.appendLog({
    documentId: updated.id,
    documentTitleSnapshot: updated.title,
    ...auditCtx,
    action: "UPDATE_METADATA"
  });

  return LockerDocumentModel.toPublic(updated);
}

async function unlockDocument({ id, password, req }) {
  const doc = await getAuthorizedDocument(id, req.user);
  const auditCtx = getAuditContext(req);
  const stage = Number(doc.lockoutStage || 0);

  // When in decoy-corrupted state, allow opening ONLY with the emailed recovery password
  if (stage >= 2) {
    const matchesRecovery =
      Boolean(doc.recoveryCodeHash) &&
      timingSafeEqualHex(hashSecret(password), doc.recoveryCodeHash);

    if (!matchesRecovery) {
      throw new AppError(FAKE_CORRUPTED_MESSAGE, 422);
    }

    const ciphertext = await readEncryptedFile(doc.storageFilename);
    const plainBuffer = await decryptBuffer(ciphertext, password, doc);
    await resetPasswordLockout(doc.id);

    await LockerAuditLogModel.appendLog({
      documentId: doc.id,
      documentTitleSnapshot: doc.title,
      ...auditCtx,
      action: "RECOVERY_UNLOCK"
    });

    return {
      buffer: plainBuffer,
      mimeType: doc.mimeType,
      filename: sanitizeDownloadFilename(doc.originalFilename)
    };
  }

  assertDocumentNotLocked(doc);

  const ciphertext = await readEncryptedFile(doc.storageFilename);

  let plainBuffer;
  try {
    plainBuffer = await decryptBuffer(ciphertext, password, doc);
  } catch {
    throw await recordFailedPasswordAttempt({ doc, auditCtx });
  }

  if (
    Number(doc.failedAttempts || 0) > 0 ||
    Number(doc.lockoutStage || 0) > 0 ||
    doc.lockedUntil
  ) {
    await resetPasswordLockout(doc.id);
  }

  await LockerAuditLogModel.appendLog({
    documentId: doc.id,
    documentTitleSnapshot: doc.title,
    ...auditCtx,
    action: "UNLOCK"
  });

  return {
    buffer: plainBuffer,
    mimeType: doc.mimeType,
    filename: sanitizeDownloadFilename(doc.originalFilename)
  };
}

async function changeDocumentPassword({
  id,
  currentPassword,
  newPassword,
  otp,
  req
}) {
  const doc = await getAuthorizedDocument(id, req.user);
  assertDocumentNotLocked(doc);
  const auditCtx = getAuditContext(req);

  if (doc.ownerEmail) {
    await lockerOtpService.consumeChangePasswordOtp({
      doc,
      userId: req.user.id,
      otp
    });
  }

  const oldCiphertext = await readEncryptedFile(doc.storageFilename);
  let plainBuffer;
  try {
    plainBuffer = await decryptBuffer(oldCiphertext, currentPassword, doc);
  } catch {
    throw await recordFailedPasswordAttempt({
      doc,
      auditCtx,
      context: "change_password"
    });
  }

  const newEncrypted = await encryptBuffer(plainBuffer, newPassword);
  plainBuffer.fill(0); // wipe plaintext from memory as soon as re-encrypted

  const newStorageFilename = generateStorageFilename();
  await writeEncryptedFile(newStorageFilename, newEncrypted.ciphertext);

  const oldStorageFilename = doc.storageFilename;
  let updated;
  try {
    updated = await LockerDocumentModel.update(doc.id, {
      storage_filename: newStorageFilename,
      encryption_alg: newEncrypted.encryptionAlg,
      kdf_alg: newEncrypted.kdfAlg,
      kdf_salt: newEncrypted.kdfSalt,
      kdf_params: JSON.stringify(newEncrypted.kdfParams),
      iv: newEncrypted.iv,
      auth_tag: newEncrypted.authTag,
      plaintext_sha256: newEncrypted.plaintextSha256,
      recovery_secret_enc: doc.ownerEmail
        ? wrapRecoveryPassword(newPassword)
        : null,
      recovery_code_hash: null,
      failed_attempts: 0,
      lockout_stage: 0,
      locked_until: null
    });
  } catch (err) {
    await deleteEncryptedFile(newStorageFilename);
    throw err;
  }

  await deleteEncryptedFile(oldStorageFilename);

  await LockerAuditLogModel.appendLog({
    documentId: updated.id,
    documentTitleSnapshot: updated.title,
    ...auditCtx,
    action: "CHANGE_PASSWORD"
  });

  return LockerDocumentModel.toPublic(updated);
}

async function deleteDocument({ id, password, req }) {
  const doc = await getAuthorizedDocument(id, req.user);
  assertDocumentNotLocked(doc);
  const auditCtx = getAuditContext(req);

  const ciphertext = await readEncryptedFile(doc.storageFilename);
  let plainBuffer;
  try {
    plainBuffer = await decryptBuffer(ciphertext, password, doc);
    plainBuffer.fill(0); // wipe plaintext immediately after verifying password
  } catch {
    throw await recordFailedPasswordAttempt({
      doc,
      auditCtx,
      context: "delete"
    });
  }

  // Log BEFORE deleting so document_id links cleanly (FK uses ON DELETE SET NULL)
  await LockerAuditLogModel.appendLog({
    documentId: doc.id,
    documentTitleSnapshot: doc.title,
    ...auditCtx,
    action: "DELETE"
  });

  await LockerDocumentModel.remove(doc.id);
  await deleteEncryptedFile(doc.storageFilename);

  return { deletedId: String(doc.id) };
}

async function getDocumentLogs({ id, req }) {
  const doc = await getAuthorizedDocument(id, req.user);
  return LockerAuditLogModel.findByDocumentId(doc.id);
}

async function verifyFullAuditChain() {
  const rows = await LockerAuditLogModel.findAllChronological();
  return verifyAuditChain(rows);
}

async function sendChangePasswordOtp({ id, req }) {
  const doc = await getAuthorizedDocument(id, req.user);
  assertDocumentNotLocked(doc);
  return lockerOtpService.sendChangePasswordOtp({ doc, userId: req.user.id });
}

async function resendRecoveryEmail({ id, req }) {
  const doc = await getAuthorizedDocument(id, req.user);
  if (Number(doc.lockoutStage || 0) < 2) {
    throw new AppError("This document is not in recovery mode.", 400);
  }
  if (!doc.ownerEmail || !doc.recoverySecretEnc || !doc.recoveryCodeHash) {
    throw new AppError(
      "No recovery email is available for this document.",
      400
    );
  }
  const recoveryPassword = unwrapRecoveryPassword(doc.recoverySecretEnc);
  if (!recoveryPassword) {
    throw new AppError("Unable to retrieve recovery password.", 500);
  }
  await sendLockerRecoveryPasswordEmail({
    to: doc.ownerEmail,
    documentTitle: doc.title,
    recoveryPassword
  });
  return { sent: true };
}

module.exports = {
  listDocuments,
  uploadDocument,
  updateDocumentMetadata,
  unlockDocument,
  changeDocumentPassword,
  sendChangePasswordOtp,
  resendRecoveryEmail,
  deleteDocument,
  getDocumentLogs,
  verifyFullAuditChain
};
