module.exports = {
  name: "005_attendance_punch_source",
  async up(db) {
    await db.query(`
      ALTER TABLE attendance_punches
      ADD COLUMN source ENUM('device', 'manual') NOT NULL DEFAULT 'device'
      AFTER punch_at
    `);
  }
};
