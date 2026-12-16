const TABLES = ["users", "contractors", "employees", "shift_rosters"];

async function columnExists(db, tableName, columnName) {
  const [rows] = await db.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
     LIMIT 1`,
    [tableName, columnName]
  );
  return rows.length > 0;
}

module.exports = {
  name: "003_ensure_timestamps",
  async up(db) {
    for (const table of TABLES) {
      if (!(await columnExists(db, table, "created_at"))) {
        await db.query(
          `ALTER TABLE \`${table}\`
           ADD COLUMN created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP`
        );
      }
      if (!(await columnExists(db, table, "updated_at"))) {
        await db.query(
          `ALTER TABLE \`${table}\`
           ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`
        );
      }
    }
  }
};
