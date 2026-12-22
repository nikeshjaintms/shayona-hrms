module.exports = {
  name: "015_user_token_version",
  async up(db) {
    const [columns] = await db.query(
      `
      SELECT COLUMN_NAME
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'users'
        AND COLUMN_NAME = 'token_version'
      LIMIT 1
      `
    );

    if (columns.length === 0) {
      await db.query(
        "ALTER TABLE users ADD COLUMN token_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER is_active"
      );
    }
  }
};
