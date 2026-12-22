module.exports = {
  name: "014_remove_locker_category",
  async up(db) {
    const [indexes] = await db.query(
      `
      SELECT INDEX_NAME
      FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'locker_documents'
        AND INDEX_NAME = 'idx_locker_category'
      LIMIT 1
      `
    );

    if (indexes.length > 0) {
      await db.query(
        "ALTER TABLE locker_documents DROP INDEX idx_locker_category"
      );
    }

    const [columns] = await db.query(
      `
      SELECT COLUMN_NAME
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'locker_documents'
        AND COLUMN_NAME = 'category'
      LIMIT 1
      `
    );

    if (columns.length > 0) {
      await db.query("ALTER TABLE locker_documents DROP COLUMN category");
    }
  }
};
