const fs = require("fs");
const path = require("path");
const { getPool } = require("./db");

const MIGRATIONS_DIR = path.resolve(__dirname, "../migrations");

async function ensureMigrationsTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS migrations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(160) NOT NULL UNIQUE,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

function loadMigrationModules() {
  if (!fs.existsSync(MIGRATIONS_DIR)) return [];
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => /^\d+_.+\.js$/.test(file))
    .sort((a, b) => a.localeCompare(b))
    .map((file) => require(path.join(MIGRATIONS_DIR, file)));
}

async function runMigrations() {
  const pool = getPool();
  await ensureMigrationsTable(pool);

  const [appliedRows] = await pool.query("SELECT name FROM migrations");
  const applied = new Set(appliedRows.map((row) => row.name));

  const migrations = loadMigrationModules();
  const newlyApplied = [];

  for (const migration of migrations) {
    if (!migration?.name || typeof migration.up !== "function") continue;
    if (applied.has(migration.name)) continue;

    await migration.up(pool);
    await pool.query("INSERT INTO migrations (name) VALUES (?)", [
      migration.name
    ]);
    newlyApplied.push(migration.name);
  }

  return newlyApplied;
}

module.exports = { runMigrations };
