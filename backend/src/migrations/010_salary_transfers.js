module.exports = {
  name: "010_salary_transfers",
  async up(db) {
    await db.query(`
      CREATE TABLE IF NOT EXISTS salary_transfers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id INT NOT NULL,
        salary_month VARCHAR(7) NOT NULL,
        department_name VARCHAR(120) NOT NULL DEFAULT '',
        per_hour_charge DECIMAL(12,2) NOT NULL DEFAULT 0,
        present_days INT UNSIGNED NOT NULL DEFAULT 0,
        worked_hours DECIMAL(8,2) NOT NULL DEFAULT 0,
        overtime_hours DECIMAL(8,2) NOT NULL DEFAULT 0,
        regular_pay DECIMAL(12,2) NOT NULL DEFAULT 0,
        overtime_pay DECIMAL(12,2) NOT NULL DEFAULT 0,
        allowances_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
        pf_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
        deductions_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
        net_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
        status ENUM('Pending', 'Transferred') NOT NULL DEFAULT 'Transferred',
        transferred_by INT DEFAULT NULL,
        transferred_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_salary_transfer_emp_month (employee_id, salary_month),
        KEY idx_salary_transfer_month (salary_month),
        CONSTRAINT fk_salary_transfer_employee
          FOREIGN KEY (employee_id) REFERENCES employees(id)
          ON DELETE CASCADE,
        CONSTRAINT fk_salary_transfer_user
          FOREIGN KEY (transferred_by) REFERENCES users(id)
          ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }
};
