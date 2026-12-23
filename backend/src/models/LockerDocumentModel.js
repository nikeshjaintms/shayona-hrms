const BaseModel = require("./BaseModel");
const { maskEmail } = require("../utils/recoveryCrypto");

class LockerDocumentModel extends BaseModel {
  constructor() {
    super({
      tableName: "locker_documents",
      fields: [
        "employee_id",
        "owner_user_id",
        "title",
        "original_filename",
        "mime_type",
        "file_size_bytes",
        "storage_filename",
        "encryption_alg",
        "kdf_alg",
        "kdf_salt",
        "kdf_params",
        "iv",
        "auth_tag",
        "plaintext_sha256",
        "password_hint",
        "owner_email",
        "email_verified_at",
        "recovery_secret_enc",
        "recovery_code_hash",
        "failed_attempts",
        "lockout_stage",
        "locked_until",
        "created_by"
      ],
      defaultEmptyFields: ["password_hint"]
    });
  }

  async getVaultStats(where = {}, conn = null) {
    const whereObj = this.buildWhereClause(where);
    const [rows] = await this.getRunner(conn).query(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(file_size_bytes), 0) AS total_bytes FROM ${this.tableSql} ${whereObj.sql}`,
      whereObj.params
    );
    return {
      total: Number(rows[0]?.cnt || 0),
      totalBytes: Number(rows[0]?.total_bytes || 0)
    };
  }

  // SAFE shape for API responses — NEVER expose storageFilename or crypto fields
  toPublic(doc) {
    if (!doc) return null;
    return {
      id: doc.id,
      employeeId: doc.employeeId ? String(doc.employeeId) : null,
      ownerUserId: doc.ownerUserId ? String(doc.ownerUserId) : null,
      title: doc.title,
      originalFilename: doc.originalFilename,
      mimeType: doc.mimeType,
      fileSizeBytes: Number(doc.fileSizeBytes || 0),
      passwordHint: doc.passwordHint || "",
      ownerEmailMasked: doc.ownerEmail ? maskEmail(doc.ownerEmail) : "",
      emailVerified: Boolean(doc.emailVerifiedAt && doc.ownerEmail),
      recoveryPending:
        Number(doc.lockoutStage || 0) >= 2 && Boolean(doc.recoveryCodeHash),
      createdBy: doc.createdBy ? String(doc.createdBy) : null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt
    };
  }
}

module.exports = new LockerDocumentModel();
