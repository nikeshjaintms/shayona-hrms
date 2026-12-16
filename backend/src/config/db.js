const mysql = require("mysql2/promise");
const { env } = require("./env");
const { logger } = require("./logger");

let pool = null;
let dbConnected = false;

async function connectDatabase() {
  const { host, port, user, password, database } = env.mysql;
  const safeDbName = String(database).replace(/[^A-Za-z0-9_]/g, "");

  const adminConn = await mysql.createConnection({
    host,
    port,
    user,
    password,
    connectTimeout: 4000
  });
  await adminConn.query(
    `CREATE DATABASE IF NOT EXISTS \`${safeDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await adminConn.end();

  pool = mysql.createPool({
    host,
    port,
    user,
    password,
    database: safeDbName,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  await pool.query("SELECT 1");

  dbConnected = true;
  if (!env.isTest) {
    logger.info({ host, port, database: safeDbName }, "Connected to MySQL");
  }
  return { connected: true, mode: "mysql" };
}

async function pingDatabase() {
  if (!pool) return false;
  try {
    await pool.query("SELECT 1");
    dbConnected = true;
    return true;
  } catch {
    dbConnected = false;
    return false;
  }
}

function getPool() {
  if (!pool) {
    throw new Error(
      "Database pool is not initialized. Call connectDatabase() first."
    );
  }
  return pool;
}

function isDbConnected() {
  return dbConnected && pool !== null;
}

async function withTransaction(work) {
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
    dbConnected = false;
  }
}

module.exports = {
  connectDatabase,
  pingDatabase,
  getPool,
  isDbConnected,
  withTransaction,
  closePool
};
