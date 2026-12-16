const { env } = require("./config/env");
const { closePool, connectDatabase } = require("./config/db");
const { logger } = require("./config/logger");
const { runMigrations } = require("./config/migrator");
const { app } = require("./app");
const authService = require("./services/authService");

async function initializeServer() {
  await connectDatabase();
  await runMigrations();
  if (env.seedDefaultUsers) {
    await authService.seedDefaultUsers();
  }
}

let activeServer = null;
let isShuttingDown = false;

async function shutdownServer(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info({ signal }, "Received shutdown signal, closing server");

  const forceExitTimer = setTimeout(() => {
    logger.error("Forced exit after graceful shutdown timeout");
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    if (activeServer) {
      await new Promise((resolve, reject) => {
        activeServer.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await closePool();
    clearTimeout(forceExitTimer);
    logger.info("Server and database pool closed cleanly");
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, "Error during graceful shutdown");
    process.exit(1);
  }
}

if (require.main === module) {
  initializeServer()
    .then(() => {
      activeServer = app.listen(env.port, () => {
        logger.info({ port: env.port }, "Shayona HRMS backend started");
      });
      process.on("SIGTERM", () => shutdownServer("SIGTERM"));
      process.on("SIGINT", () => shutdownServer("SIGINT"));
    })
    .catch((error) => {
      logger.fatal({ err: error }, "Failed to start Shayona HRMS backend");
      process.exit(1);
    });
}

module.exports = { app, initializeServer, shutdownServer };
