const path = require("path");
const dotenv = require("dotenv");

dotenv.config({
  path: path.resolve(__dirname, "../../.env"),
  quiet: true
});

const DEFAULT_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"];

function parseCorsOrigins(rawOrigin) {
  if (!rawOrigin) return DEFAULT_ORIGINS;
  const list = String(rawOrigin)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (list.includes("*")) {
    throw new Error("Wildcard (*) is not allowed in CORS_ORIGIN");
  }

  return list.length > 0 ? list : DEFAULT_ORIGINS;
}

function parsePositiveInt(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseCookieSameSite(rawValue) {
  const normalized = String(rawValue || "lax")
    .trim()
    .toLowerCase();
  if (["lax", "strict", "none"].includes(normalized)) {
    return normalized;
  }
  return "lax";
}

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  throw new Error(
    "JWT_SECRET is missing. Please set JWT_SECRET in backend/.env."
  );
}

const nodeEnv = process.env.NODE_ENV || "development";
const isProd = nodeEnv === "production";
const isTest = nodeEnv === "test";
const baseDatabase = process.env.MYSQL_DATABASE || "shayona_hrms";
const activeDatabase = isTest
  ? process.env.MYSQL_TEST_DATABASE || `${baseDatabase}_test`
  : baseDatabase;
const cookieSameSite = parseCookieSameSite(process.env.COOKIE_SAME_SITE);

const env = {
  nodeEnv,
  isProd,
  isTest,
  logLevel: process.env.LOG_LEVEL || "info",
  port: Number(process.env.PORT || 5000),
  corsOrigins: parseCorsOrigins(
    process.env.CORS_ORIGIN || process.env.CLIENT_ORIGIN
  ),
  cookie: {
    sameSite: cookieSameSite,
    secure: isProd || cookieSameSite === "none"
  },
  rateLimit: {
    windowMs: parsePositiveInt(
      process.env.RATE_LIMIT_WINDOW_MS,
      15 * 60 * 1000
    ),
    loginMax: parsePositiveInt(process.env.RATE_LIMIT_LOGIN_MAX, 10),
    apiMax: parsePositiveInt(process.env.RATE_LIMIT_API_MAX, 300)
  },
  seedDefaultUsers: !isProd && process.env.SEED_DEFAULT_USERS === "true",
  mysql: {
    host: process.env.MYSQL_HOST || "127.0.0.1",
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || "root",
    password: process.env.MYSQL_PASSWORD ?? "",
    database: activeDatabase
  },
  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || "1d"
  },
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from:
      process.env.SMTP_FROM ||
      process.env.SMTP_USER ||
      "no-reply@shayonaglass.com"
  },
  locker: {
    recoverySecret: process.env.LOCKER_RECOVERY_SECRET || ""
  }
};

module.exports = { env, parseCorsOrigins };
