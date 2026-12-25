module.exports = {
  name: "020_remove_entry_required",
  async up(db) {
    const [existingCols] = await db.query(
      `
      SELECT COLUMN_NAME
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'employees'
        AND COLUMN_NAME = 'entry_required'
      `
    );

    if (existingCols.length > 0) {
      await db.query("ALTER TABLE employees DROP COLUMN entry_required");
    }
  }
};
