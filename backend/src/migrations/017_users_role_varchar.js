module.exports = {
  name: "017_users_role_varchar",
  async up(db) {
    const [columns] = await db.query(
      `
      SELECT DATA_TYPE, COLUMN_TYPE
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'users'
        AND COLUMN_NAME = 'role'
      LIMIT 1
      `
    );

    if (
      columns.length > 0 &&
      String(columns[0].DATA_TYPE || "").toLowerCase() === "enum"
    ) {
      await db.query(
        "ALTER TABLE users MODIFY COLUMN role VARCHAR(60) NOT NULL DEFAULT 'employee'"
      );
    }
  }
};
