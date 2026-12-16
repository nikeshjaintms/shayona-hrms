module.exports = {
  name: "001_initial_schema",
  async up(db) {
    await db.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('admin', 'hr', 'employee') NOT NULL DEFAULT 'employee',
        department VARCHAR(120) NOT NULL DEFAULT 'General',
        employee_id VARCHAR(40) DEFAULT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        last_login_at DATETIME DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS contractors (
        id INT AUTO_INCREMENT PRIMARY KEY,
        contractor_code VARCHAR(30) NOT NULL UNIQUE,
        contractor_name VARCHAR(150) NOT NULL,
        contact_person VARCHAR(120) NOT NULL DEFAULT '',
        mobile VARCHAR(20) NOT NULL DEFAULT '',
        email VARCHAR(160) NOT NULL DEFAULT '',
        gst_no VARCHAR(30) NOT NULL DEFAULT '',
        address VARCHAR(255) NOT NULL DEFAULT '',
        status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS employees (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_code VARCHAR(30) NOT NULL UNIQUE,
        code_alias VARCHAR(40) NOT NULL DEFAULT '',
        name VARCHAR(150) NOT NULL,
        father_name VARCHAR(150) NOT NULL DEFAULT '',
        date_of_birth_enabled TINYINT(1) NOT NULL DEFAULT 0,
        date_of_birth VARCHAR(20) NOT NULL DEFAULT '',
        sex ENUM('M', 'F') NOT NULL DEFAULT 'M',
        email VARCHAR(160) NOT NULL DEFAULT '',
        qualification VARCHAR(100) NOT NULL DEFAULT '',
        permanent_address VARCHAR(255) NOT NULL DEFAULT '',
        local_address VARCHAR(255) NOT NULL DEFAULT '',
        city VARCHAR(100) NOT NULL DEFAULT '',
        pin VARCHAR(20) NOT NULL DEFAULT '',
        state VARCHAR(100) NOT NULL DEFAULT '',
        mobile VARCHAR(20) NOT NULL DEFAULT '',
        experience_history VARCHAR(350) NOT NULL DEFAULT '',
        aadhaar_no VARCHAR(30) NOT NULL DEFAULT '',
        pan_no VARCHAR(20) NOT NULL DEFAULT '',
        photo MEDIUMTEXT,
        company_id VARCHAR(120) NOT NULL DEFAULT '01 - Shayona Glass Decor Pvt Ltd',
        company_name VARCHAR(120) NOT NULL DEFAULT 'Shayona Glass Decor Pvt Ltd',
        department_id VARCHAR(120) NOT NULL DEFAULT '01 - STAFF',
        department_name VARCHAR(120) NOT NULL DEFAULT 'STAFF',
        designation_id VARCHAR(120) NOT NULL DEFAULT '01 - STAFF',
        designation_name VARCHAR(120) NOT NULL DEFAULT 'STAFF',
        category_id VARCHAR(120) NOT NULL DEFAULT '01 - DEMO',
        category_name VARCHAR(120) NOT NULL DEFAULT 'DEMO',
        contractor_id INT DEFAULT NULL,
        contractor_name VARCHAR(150) NOT NULL DEFAULT '',
        ot_allowed ENUM('Y', 'N') NOT NULL DEFAULT 'Y',
        swipe_card_no VARCHAR(40) NOT NULL DEFAULT '',
        joining_date_enabled TINYINT(1) NOT NULL DEFAULT 0,
        joining_date VARCHAR(20) NOT NULL DEFAULT '',
        resign_date_enabled TINYINT(1) NOT NULL DEFAULT 0,
        resign_date VARCHAR(20) NOT NULL DEFAULT '',
        entry_required VARCHAR(10) NOT NULL DEFAULT '2',
        status ENUM('Active', 'Inactive', 'Resigned') NOT NULL DEFAULT 'Active',
        user_id VARCHAR(20) NOT NULL,
        shift_type VARCHAR(10) NOT NULL DEFAULT 'F',
        shift1 VARCHAR(80) NOT NULL DEFAULT 'NA',
        weekly_off1 VARCHAR(16) NOT NULL DEFAULT 'SUN',
        weekly_off2 VARCHAR(16) NOT NULL DEFAULT 'SUN',
        saturday_off TEXT,
        saturday_half_day TEXT,
        show_overtime TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Backfill contractor columns on legacy employees tables created before contractors existed
    const [empCols] = await db.query("SHOW COLUMNS FROM employees");
    const colNames = new Set(empCols.map((c) => c.Field));
    if (!colNames.has("contractor_id")) {
      await db.query(
        "ALTER TABLE employees ADD COLUMN contractor_id INT DEFAULT NULL AFTER category_name"
      );
    }
    if (!colNames.has("contractor_name")) {
      await db.query(
        "ALTER TABLE employees ADD COLUMN contractor_name VARCHAR(150) NOT NULL DEFAULT '' AFTER contractor_id"
      );
    }

    await db.query(`
      CREATE TABLE IF NOT EXISTS shift_rosters (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id INT NOT NULL,
        roster_date VARCHAR(20) NOT NULL,
        shift_key VARCHAR(20) NOT NULL,
        shift_type VARCHAR(10) NOT NULL DEFAULT 'F',
        shift1 VARCHAR(80) NOT NULL DEFAULT 'NA',
        note VARCHAR(255) NOT NULL DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_emp_date (employee_id, roster_date),
        CONSTRAINT fk_roster_employee
          FOREIGN KEY (employee_id) REFERENCES employees(id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }
};
