const { closePool, connectDatabase } = require("../config/db");
const { runMigrations } = require("../config/migrator");

async function main() {
  try {
    await connectDatabase();
    const applied = await runMigrations();
    if (applied.length === 0) {
      console.log("Database migrations are already up to date.");
    } else {
      console.log(`Applied migrations: ${applied.join(", ")}`);
    }
  } finally {
    await closePool();
  }
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
