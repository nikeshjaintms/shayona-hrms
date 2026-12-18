module.exports = {
  name: "008_salary_rates",
  async up(db) {
    const [columns] = await db.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'salary_structures'`
    );
    const existing = new Set(columns.map((c) => c.COLUMN_NAME));
    const alters = [];

    if (!existing.has("salary_type")) {
      alters.push(
        "ADD COLUMN salary_type ENUM('Monthly', 'Per Day', 'Per Hour') NOT NULL DEFAULT 'Monthly' AFTER employee_id"
      );
    }
    if (!existing.has("per_day_salary")) {
      alters.push(
        "ADD COLUMN per_day_salary DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER basic_salary"
      );
    }
    if (!existing.has("per_hour_charge")) {
      alters.push(
        "ADD COLUMN per_hour_charge DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER per_day_salary"
      );
    }
    if (!existing.has("working_days_per_month")) {
      alters.push(
        "ADD COLUMN working_days_per_month SMALLINT UNSIGNED NOT NULL DEFAULT 26 AFTER per_hour_charge"
      );
    }
    if (!existing.has("working_hours_per_day")) {
      alters.push(
        "ADD COLUMN working_hours_per_day DECIMAL(5,2) NOT NULL DEFAULT 8.00 AFTER working_days_per_month"
      );
    }

    if (alters.length > 0) {
      await db.query(`ALTER TABLE salary_structures ${alters.join(", ")}`);
    }
  }
};
