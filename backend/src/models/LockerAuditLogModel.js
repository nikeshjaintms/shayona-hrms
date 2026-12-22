const BaseModel = require("./BaseModel");
const { getPool } = require("../config/db");
const {
  GENESIS_HASH,
  computeAuditEntryHash,
  toIsoTimestamp
} = require("../utils/auditHashChain");

class LockerAuditLogModel extends BaseModel {
  constructor() {
    super({
      tableName: "locker_audit_logs",
      fields: [
        "document_id",
        "document_title_snapshot",
        "user_id",
        "action",
        "ip_address",
        "user_agent",
        "details_json",
        "prev_hash",
        "entry_hash",
        "created_at"
      ],
      defaultEmptyFields: [
        "document_title_snapshot",
        "ip_address",
        "user_agent"
      ]
    });
  }

  async appendLog({
    documentId = null,
    documentTitleSnapshot = "",
    userId = null,
    action,
    ipAddress = "",
    userAgent = "",
    details = null
  }) {
    const conn = await getPool().getConnection();
    try {
      await conn.beginTransaction();

      // Lock the latest block so concurrent requests don't fork the hash chain
      const [latestRows] = await conn.query(
        "SELECT entry_hash FROM locker_audit_logs ORDER BY id DESC LIMIT 1 FOR UPDATE"
      );
      const prevHash = latestRows[0]?.entry_hash || GENESIS_HASH;

      const createdAt = new Date();
      const createdAtIso = toIsoTimestamp(createdAt);

      const safeTitle = String(documentTitleSnapshot || "").slice(0, 180);
      const safeIp = String(ipAddress || "").slice(0, 64);
      const safeUa = String(userAgent || "").slice(0, 255);

      const entryHash = computeAuditEntryHash({
        prevHash,
        documentId: documentId ? Number(documentId) : null,
        documentTitleSnapshot: safeTitle,
        userId: userId ? Number(userId) : null,
        action,
        ipAddress: safeIp,
        userAgent: safeUa,
        createdAtIso
      });

      const [result] = await conn.query(
        `INSERT INTO locker_audit_logs (
          document_id, document_title_snapshot, user_id, action,
          ip_address, user_agent, details_json, prev_hash, entry_hash, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          documentId ? Number(documentId) : null,
          safeTitle,
          userId ? Number(userId) : null,
          action,
          safeIp,
          safeUa,
          details ? JSON.stringify(details) : null,
          prevHash,
          entryHash,
          createdAt
        ]
      );

      await conn.commit();
      return this.findById(result.insertId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async findAllChronological() {
    return this.findAll({ orderBy: "id ASC" });
  }

  async findByDocumentId(documentId) {
    return this.findAll({
      where: { document_id: Number(documentId) },
      orderBy: "id DESC"
    });
  }
}

module.exports = new LockerAuditLogModel();
