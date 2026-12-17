module.exports = {
  name: "004_attendance_punches",
  async up(db) {
    await db.query(`
      CREATE TABLE IF NOT EXISTS attendance_punches (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id INT NOT NULL,
        punch_at DATETIME NOT NULL,
        imported_by INT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_employee_punch (employee_id, punch_at),
        KEY idx_attendance_punch_at (punch_at),
        CONSTRAINT fk_attendance_punch_employee
          FOREIGN KEY (employee_id) REFERENCES employees(id)
          ON DELETE CASCADE,
        CONSTRAINT fk_attendance_punch_importer
          FOREIGN KEY (imported_by) REFERENCES users(id)
          ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }
};
