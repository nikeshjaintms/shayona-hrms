module.exports = {
  name: "006_attendance_excel_source",
  async up(db) {
    await db.query(`
      ALTER TABLE attendance_punches
      MODIFY COLUMN source ENUM('device', 'manual', 'excel') NOT NULL DEFAULT 'device'
      AFTER punch_at
    `);
  }
};
