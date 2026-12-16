async function indexExists(db, tableName, indexName) {
  const [rows] = await db.query(
    `SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?
     LIMIT 1`,
    [tableName, indexName]
  );
  return rows.length > 0;
}

async function constraintExists(db, tableName, constraintName) {
  const [rows] = await db.query(
    `SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?
     LIMIT 1`,
    [tableName, constraintName]
  );
  return rows.length > 0;
}

module.exports = {
  name: "002_indexes_and_foreign_keys",
  async up(db) {
    if (!(await indexExists(db, "employees", "idx_employees_contractor_id"))) {
      await db.query(
        "ALTER TABLE employees ADD INDEX idx_employees_contractor_id (contractor_id)"
      );
    }

    if (!(await indexExists(db, "employees", "idx_employees_department_id"))) {
      await db.query(
        "ALTER TABLE employees ADD INDEX idx_employees_department_id (department_id)"
      );
    }

    if (!(await indexExists(db, "employees", "idx_employees_status"))) {
      await db.query(
        "ALTER TABLE employees ADD INDEX idx_employees_status (status)"
      );
    }

    if (!(await indexExists(db, "shift_rosters", "uniq_emp_date"))) {
      const [duplicates] = await db.query(
        `SELECT employee_id, roster_date, COUNT(*) AS cnt
         FROM shift_rosters
         GROUP BY employee_id, roster_date
         HAVING cnt > 1`
      );
      if (duplicates.length > 0) {
        throw new Error(
          `Cannot add UNIQUE key on shift_rosters(employee_id, roster_date): found ${duplicates.length} duplicate pair(s)`
        );
      }

      await db.query(
        "ALTER TABLE shift_rosters ADD UNIQUE KEY uniq_emp_date (employee_id, roster_date)"
      );
    }

    if (!(await constraintExists(db, "employees", "fk_employee_contractor"))) {
      const [orphans] = await db.query(
        `SELECT e.id, e.contractor_id
         FROM employees e
         LEFT JOIN contractors c ON c.id = e.contractor_id
         WHERE e.contractor_id IS NOT NULL AND c.id IS NULL
         LIMIT 5`
      );
      if (orphans.length > 0) {
        throw new Error(
          `Cannot add fk_employee_contractor: found ${orphans.length} employee row(s) referencing missing contractor_id`
        );
      }

      await db.query(
        `ALTER TABLE employees
         ADD CONSTRAINT fk_employee_contractor
         FOREIGN KEY (contractor_id) REFERENCES contractors(id)
         ON DELETE RESTRICT
         ON UPDATE CASCADE`
      );
    }

    if (!(await constraintExists(db, "shift_rosters", "fk_roster_employee"))) {
      await db.query(
        `ALTER TABLE shift_rosters
         ADD CONSTRAINT fk_roster_employee
         FOREIGN KEY (employee_id) REFERENCES employees(id)
         ON DELETE CASCADE
         ON UPDATE CASCADE`
      );
    }
  }
};
