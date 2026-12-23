module.exports = {
  name: "019_locker_email_otp_recovery",
  async up(db) {
    const [existingCols] = await db.query(
      `
      SELECT COLUMN_NAME
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'locker_documents'
        AND COLUMN_NAME IN (
          'owner_email',
          'email_verified_at',
          'recovery_secret_enc',
          'recovery_code_hash'
        )
      `
    );
    const existing = new Set(existingCols.map((row) => row.COLUMN_NAME));

    if (!existing.has("owner_email")) {
      await db.query(
        "ALTER TABLE locker_documents ADD COLUMN owner_email VARCHAR(160) DEFAULT NULL AFTER password_hint"
      );
    }
    if (!existing.has("email_verified_at")) {
      await db.query(
        "ALTER TABLE locker_documents ADD COLUMN email_verified_at DATETIME DEFAULT NULL AFTER owner_email"
      );
    }
    if (!existing.has("recovery_secret_enc")) {
      await db.query(
        "ALTER TABLE locker_documents ADD COLUMN recovery_secret_enc TEXT DEFAULT NULL AFTER email_verified_at"
      );
    }
    if (!existing.has("recovery_code_hash")) {
      await db.query(
        "ALTER TABLE locker_documents ADD COLUMN recovery_code_hash VARCHAR(64) DEFAULT NULL AFTER recovery_secret_enc"
      );
    }

    await db.query(`
      CREATE TABLE IF NOT EXISTS locker_email_otps (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        document_id INT DEFAULT NULL,
        email VARCHAR(160) NOT NULL,
        purpose ENUM('upload_verify', 'change_password') NOT NULL,
        otp_hash VARCHAR(64) NOT NULL,
        attempts INT UNSIGNED NOT NULL DEFAULT 0,
        expires_at DATETIME NOT NULL,
        verified_at DATETIME DEFAULT NULL,
        used_at DATETIME DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_locker_otp_lookup (user_id, email, purpose, expires_at),
        CONSTRAINT fk_locker_otp_user
          FOREIGN KEY (user_id) REFERENCES users(id)
          ON DELETE CASCADE,
        CONSTRAINT fk_locker_otp_document
          FOREIGN KEY (document_id) REFERENCES locker_documents(id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }
};
