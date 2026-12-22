module.exports = {
  name: "013_digilocker_documents",
  async up(db) {
    await db.query(`
      CREATE TABLE IF NOT EXISTS locker_documents (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id INT DEFAULT NULL,
        owner_user_id INT NOT NULL,
        title VARCHAR(180) NOT NULL,
        category VARCHAR(60) NOT NULL DEFAULT 'OTHER',
        original_filename VARCHAR(255) NOT NULL,
        mime_type VARCHAR(120) NOT NULL,
        file_size_bytes BIGINT UNSIGNED NOT NULL,
        storage_filename VARCHAR(100) NOT NULL UNIQUE,
        encryption_alg VARCHAR(32) NOT NULL DEFAULT 'aes-256-gcm',
        kdf_alg VARCHAR(32) NOT NULL DEFAULT 'scrypt',
        kdf_salt VARCHAR(64) NOT NULL,
        kdf_params JSON NOT NULL,
        iv VARCHAR(32) NOT NULL,
        auth_tag VARCHAR(32) NOT NULL,
        plaintext_sha256 CHAR(64) NOT NULL,
        password_hint VARCHAR(120) NOT NULL DEFAULT '',
        created_by INT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_locker_employee (employee_id),
        KEY idx_locker_owner (owner_user_id),
        KEY idx_locker_category (category),
        CONSTRAINT fk_locker_employee
          FOREIGN KEY (employee_id) REFERENCES employees(id)
          ON DELETE SET NULL,
        CONSTRAINT fk_locker_owner
          FOREIGN KEY (owner_user_id) REFERENCES users(id)
          ON DELETE RESTRICT,
        CONSTRAINT fk_locker_created_by
          FOREIGN KEY (created_by) REFERENCES users(id)
          ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS locker_audit_logs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        document_id INT DEFAULT NULL,
        document_title_snapshot VARCHAR(180) NOT NULL DEFAULT '',
        user_id INT DEFAULT NULL,
        action VARCHAR(32) NOT NULL,
        ip_address VARCHAR(64) NOT NULL DEFAULT '',
        user_agent VARCHAR(255) NOT NULL DEFAULT '',
        details_json JSON DEFAULT NULL,
        prev_hash CHAR(64) NOT NULL,
        entry_hash CHAR(64) NOT NULL UNIQUE,
        created_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3),
        KEY idx_locker_audit_doc (document_id),
        KEY idx_locker_audit_user (user_id),
        KEY idx_locker_audit_action (action),
        CONSTRAINT fk_locker_audit_doc
          FOREIGN KEY (document_id) REFERENCES locker_documents(id)
          ON DELETE SET NULL,
        CONSTRAINT fk_locker_audit_user
          FOREIGN KEY (user_id) REFERENCES users(id)
          ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }
};
