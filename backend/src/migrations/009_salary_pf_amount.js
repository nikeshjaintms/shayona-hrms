module.exports = {
  name: "009_salary_pf_amount",
  async up(db) {
    const [columns] = await db.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'salary_structures'`
    );
    const existing = new Set(columns.map((c) => c.COLUMN_NAME));
    if (!existing.has("pf_amount")) {
      await db.query(
        "ALTER TABLE salary_structures ADD COLUMN pf_amount DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER medical_amount"
      );
    }
  }
};
