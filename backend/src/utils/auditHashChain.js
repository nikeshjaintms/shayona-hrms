const crypto = require("crypto");

const GENESIS_HASH = "0".repeat(64);

// Fixed-order array avoids JSON key-reordering bugs from MySQL JSON columns.
// Intentionally excludes document_id because MySQL ON DELETE SET NULL mutates it
// when a document is deleted, which would break the historical hash chain.
function computeAuditEntryHash({
  prevHash,
  documentTitleSnapshot,
  userId,
  action,
  ipAddress,
  userAgent,
  createdAtIso
}) {
  const payload = JSON.stringify([
    prevHash || GENESIS_HASH,
    documentTitleSnapshot || "",
    userId ?? null,
    action || "",
    ipAddress || "",
    userAgent || "",
    createdAtIso || ""
  ]);

  return crypto.createHash("sha256").update(payload).digest("hex");
}

function toIsoTimestamp(value) {
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString();
}

// Walks all audit rows (ordered by id ASC) to detect ANY edit or deletion
function verifyAuditChain(rows) {
  let expectedPrevHash = GENESIS_HASH;

  for (const row of rows) {
    if (row.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        total: rows.length,
        brokenAtId: row.id,
        reason: "prev_hash mismatch (an earlier row was modified or deleted)"
      };
    }

    const recomputed = computeAuditEntryHash({
      prevHash: row.prevHash,
      documentTitleSnapshot: row.documentTitleSnapshot,
      userId: row.userId,
      action: row.action,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      createdAtIso: toIsoTimestamp(row.createdAt)
    });

    if (recomputed !== row.entryHash) {
      return {
        valid: false,
        total: rows.length,
        brokenAtId: row.id,
        reason: "entry_hash mismatch (this row's data was modified)"
      };
    }

    expectedPrevHash = row.entryHash;
  }

  return { valid: true, total: rows.length, brokenAtId: null, reason: null };
}

module.exports = {
  GENESIS_HASH,
  computeAuditEntryHash,
  toIsoTimestamp,
  verifyAuditChain
};
