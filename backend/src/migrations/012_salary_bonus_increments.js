module.exports = {
  name: "012_salary_bonus_increments",
  async up(db) {
    await db.query(`
      CREATE TABLE IF NOT EXISTS salary_bonuses (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id INT NOT NULL,
        bonus_year SMALLINT UNSIGNED NOT NULL,
        bonus_date VARCHAR(10) NOT NULL DEFAULT '',
        bonus_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
        remarks VARCHAR(255) NOT NULL DEFAULT '',
        created_by INT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_bonus_emp_year (employee_id, bonus_year),
        KEY idx_bonus_year (bonus_year),
        CONSTRAINT fk_bonus_employee
          FOREIGN KEY (employee_id) REFERENCES employees(id)
          ON DELETE CASCADE,
        CONSTRAINT fk_bonus_user
          FOREIGN KEY (created_by) REFERENCES users(id)
          ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS salary_increments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id INT NOT NULL,
        effective_month VARCHAR(7) NOT NULL,
        increment_date VARCHAR(10) NOT NULL DEFAULT '',
        previous_rate DECIMAL(12,2) NOT NULL DEFAULT 0,
        increment_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
        new_rate DECIMAL(12,2) NOT NULL DEFAULT 0,
        remarks VARCHAR(255) NOT NULL DEFAULT '',
        created_by INT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_increment_emp_date (employee_id, increment_date, id),
        KEY idx_increment_month (effective_month),
        CONSTRAINT fk_increment_employee
          FOREIGN KEY (employee_id) REFERENCES employees(id)
          ON DELETE CASCADE,
        CONSTRAINT fk_increment_user
          FOREIGN KEY (created_by) REFERENCES users(id)
          ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }
};
