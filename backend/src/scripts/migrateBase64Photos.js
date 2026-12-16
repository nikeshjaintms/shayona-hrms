const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { closePool, connectDatabase, getPool } = require("../config/db");
const {
  ALLOWED_PHOTO_MIME_EXTENSIONS,
  EMPLOYEE_PHOTOS_DIR,
  EMPLOYEE_PHOTO_URL_PREFIX,
  ensureUploadDirs
} = require("../utils/fileStorage");

function parseDataUrl(value) {
  const match = String(value || "").match(
    /^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i
  );
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const ext = ALLOWED_PHOTO_MIME_EXTENSIONS[mime];
  if (!ext) return null;
  return {
    ext,
    buffer: Buffer.from(match[2], "base64")
  };
}

async function migrateBase64Photos() {
  ensureUploadDirs();
  await connectDatabase();
  const pool = getPool();

  try {
    const [rows] = await pool.query(
      "SELECT id, employee_code, photo FROM employees WHERE photo LIKE 'data:image/%'"
    );

    if (rows.length === 0) {
      console.log("No base64 employee photos found to migrate.");
      return { migrated: 0 };
    }

    // Preserve legacy base64 data until confirmed for removal
    const [cols] = await pool.query(
      "SHOW COLUMNS FROM employees LIKE 'photo_legacy'"
    );
    if (cols.length === 0) {
      await pool.query(
        "ALTER TABLE employees ADD COLUMN photo_legacy MEDIUMTEXT DEFAULT NULL AFTER photo"
      );
    }

    let migrated = 0;
    for (const row of rows) {
      const parsed = parseDataUrl(row.photo);
      if (!parsed) {
        console.warn(
          `Skipping unsupported photo data for employee ${row.employee_code}`
        );
        continue;
      }

      const filename = `${crypto.randomUUID()}${parsed.ext}`;
      const diskPath = path.join(EMPLOYEE_PHOTOS_DIR, filename);
      await fs.promises.writeFile(diskPath, parsed.buffer);

      const publicUrl = `${EMPLOYEE_PHOTO_URL_PREFIX}${filename}`;
      await pool.query(
        `UPDATE employees
         SET photo_legacy = COALESCE(photo_legacy, photo),
             photo = ?
         WHERE id = ?`,
        [publicUrl, row.id]
      );
      migrated += 1;
    }

    console.log(
      `Migrated ${migrated} employee photo(s) to ${EMPLOYEE_PHOTOS_DIR}. Legacy base64 data preserved in employees.photo_legacy.`
    );
    return { migrated };
  } finally {
    await closePool();
  }
}

if (require.main === module) {
  migrateBase64Photos().catch((error) => {
    console.error("Failed to migrate base64 photos:", error);
    process.exit(1);
  });
}

module.exports = { migrateBase64Photos, parseDataUrl };
