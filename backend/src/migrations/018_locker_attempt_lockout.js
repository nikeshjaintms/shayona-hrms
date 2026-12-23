module.exports = {
  name: "018_locker_attempt_lockout",
  async up(db) {
    const [existingCols] = await db.query(
      `
      SELECT COLUMN_NAME
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'locker_documents'
        AND COLUMN_NAME IN ('failed_attempts', 'lockout_stage', 'locked_until')
      `
    );
    const existing = new Set(existingCols.map((row) => row.COLUMN_NAME));

    if (!existing.has("failed_attempts")) {
      await db.query(
        "ALTER TABLE locker_documents ADD COLUMN failed_attempts INT UNSIGNED NOT NULL DEFAULT 0 AFTER password_hint"
      );
    }
    if (!existing.has("lockout_stage")) {
      await db.query(
        "ALTER TABLE locker_documents ADD COLUMN lockout_stage TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER failed_attempts"
      );
    }
    if (!existing.has("locked_until")) {
      await db.query(
        "ALTER TABLE locker_documents ADD COLUMN locked_until DATETIME DEFAULT NULL AFTER lockout_stage"
      );
    }
  }
};
