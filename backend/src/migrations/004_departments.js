module.exports = {
  name: "004_departments",
  async up(db) {
    await db.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        department_code VARCHAR(20) NOT NULL UNIQUE,
        department_name VARCHAR(120) NOT NULL,
        status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
        contact_person VARCHAR(100) NOT NULL DEFAULT '',
        mobile VARCHAR(20) NOT NULL DEFAULT '',
        email VARCHAR(160) NOT NULL DEFAULT '',
        gst_no VARCHAR(30) NOT NULL DEFAULT '',
        address VARCHAR(250) NOT NULL DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }
};
