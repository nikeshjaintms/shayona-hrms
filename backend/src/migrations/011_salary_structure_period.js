module.exports = {
  name: "011_salary_structure_period",
  async up(db) {
    const [columns] = await db.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'salary_structures'`
    );
    const existingCols = new Set(columns.map((c) => c.COLUMN_NAME));
    const alters = [];

    if (!existingCols.has("salary_month")) {
      alters.push(
        "ADD COLUMN salary_month VARCHAR(7) NOT NULL DEFAULT '' AFTER employee_id"
      );
    }
    if (!existingCols.has("effective_date")) {
      alters.push(
        "ADD COLUMN effective_date VARCHAR(10) NOT NULL DEFAULT '' AFTER salary_month"
      );
    }
    if (alters.length > 0) {
      await db.query(`ALTER TABLE salary_structures ${alters.join(", ")}`);
    }

    await db.query(
      `UPDATE salary_structures
       SET salary_month = COALESCE(NULLIF(salary_month, ''), DATE_FORMAT(created_at, '%Y-%m')),
           effective_date = COALESCE(NULLIF(effective_date, ''), DATE_FORMAT(created_at, '%Y-%m-%d'))
       WHERE salary_month = '' OR effective_date = ''`
    );

    const [indexes] = await db.query(
      `SELECT DISTINCT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'salary_structures'`
    );
    const indexNames = new Set(indexes.map((idx) => idx.INDEX_NAME));

    if (!indexNames.has("idx_salary_employee_id")) {
      await db.query(
        "ALTER TABLE salary_structures ADD KEY idx_salary_employee_id (employee_id)"
      );
    }
    if (indexNames.has("uniq_salary_employee")) {
      await db.query(
        "ALTER TABLE salary_structures DROP INDEX uniq_salary_employee"
      );
    }
    if (!indexNames.has("uniq_salary_employee_month")) {
      await db.query(
        "ALTER TABLE salary_structures ADD UNIQUE KEY uniq_salary_employee_month (employee_id, salary_month)"
      );
    }
  }
};
