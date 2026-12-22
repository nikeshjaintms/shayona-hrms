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

const PRIVILEGED_ROLES = new Set(["admin", "hr"]);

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

  // Encrypt plaintext buffer in memory — plaintext NEVER hits disk
  const encrypted = await encryptBuffer(file.buffer, payload.password);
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

  const ciphertext = await readEncryptedFile(doc.storageFilename);

  let plainBuffer;
  try {
    plainBuffer = await decryptBuffer(ciphertext, password, doc);
  } catch (err) {
    await LockerAuditLogModel.appendLog({
      documentId: doc.id,
      documentTitleSnapshot: doc.title,
      ...auditCtx,
      action: "FAILED_UNLOCK"
    });
    throw err;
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
  req
}) {
  const doc = await getAuthorizedDocument(id, req.user);
  const auditCtx = getAuditContext(req);

  const oldCiphertext = await readEncryptedFile(doc.storageFilename);
  let plainBuffer;
  try {
    plainBuffer = await decryptBuffer(oldCiphertext, currentPassword, doc);
  } catch (err) {
    await LockerAuditLogModel.appendLog({
      documentId: doc.id,
      documentTitleSnapshot: doc.title,
      ...auditCtx,
      action: "FAILED_UNLOCK",
      details: { context: "change_password" }
    });
    throw err;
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
      plaintext_sha256: newEncrypted.plaintextSha256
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
  const auditCtx = getAuditContext(req);

  const ciphertext = await readEncryptedFile(doc.storageFilename);
  let plainBuffer;
  try {
    plainBuffer = await decryptBuffer(ciphertext, password, doc);
    plainBuffer.fill(0); // wipe plaintext immediately after verifying password
  } catch (err) {
    await LockerAuditLogModel.appendLog({
      documentId: doc.id,
      documentTitleSnapshot: doc.title,
      ...auditCtx,
      action: "FAILED_UNLOCK",
      details: { context: "delete" }
    });
    throw err;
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

module.exports = {
  listDocuments,
  uploadDocument,
  updateDocumentMetadata,
  unlockDocument,
  changeDocumentPassword,
  deleteDocument,
  getDocumentLogs,
  verifyFullAuditChain
};
