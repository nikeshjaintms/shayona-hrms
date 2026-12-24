const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { env } = require("../config/env");

// Kept OUTSIDE backend/uploads so express.static("/uploads") can NEVER serve it.
// Tests use an isolated directory so running Jest never touches live encrypted files.
const LOCKER_STORAGE_DIR = path.resolve(
  __dirname,
  env.isTest
    ? "../../private_storage/locker_test"
    : "../../private_storage/locker"
);

function ensureLockerDir() {
  fs.mkdirSync(LOCKER_STORAGE_DIR, { recursive: true });
}

function generateStorageFilename() {
  return `${crypto.randomUUID()}.enc`;
}

// Safely resolve a filename and block path traversal (e.g. "../../.env")
function resolveLockerFilePath(storageFilename) {
  const safeName = path.basename(String(storageFilename || ""));
  if (!safeName || !safeName.endsWith(".enc")) {
    throw new Error("Invalid locker storage filename");
  }

  const targetPath = path.resolve(LOCKER_STORAGE_DIR, safeName);
  if (!targetPath.startsWith(LOCKER_STORAGE_DIR + path.sep)) {
    throw new Error("Invalid locker storage path");
  }
  return targetPath;
}

async function writeEncryptedFile(storageFilename, encryptedBuffer) {
  ensureLockerDir();
  const targetPath = resolveLockerFilePath(storageFilename);
  await fs.promises.writeFile(targetPath, encryptedBuffer, { mode: 0o600 });
  return targetPath;
}

async function readEncryptedFile(storageFilename) {
  const targetPath = resolveLockerFilePath(storageFilename);
  return fs.promises.readFile(targetPath);
}

async function deleteEncryptedFile(storageFilename) {
  const targetPath = resolveLockerFilePath(storageFilename);
  try {
    await fs.promises.unlink(targetPath);
  } catch (err) {
    if (err?.code !== "ENOENT") {
      throw err;
    }
  }
}

module.exports = {
  LOCKER_STORAGE_DIR,
  ensureLockerDir,
  generateStorageFilename,
  writeEncryptedFile,
  readEncryptedFile,
  deleteEncryptedFile
};
