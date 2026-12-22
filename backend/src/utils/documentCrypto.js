const crypto = require("crypto");
const { promisify } = require("util");
const { AppError } = require("./AppError");

const scryptAsync = promisify(crypto.scrypt);

const ENCRYPTION_ALG = "aes-256-gcm";
const KDF_ALG = "scrypt";
const DEFAULT_KDF_PARAMS = { N: 16384, r: 8, p: 1 };
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function parseKdfParams(rawParams) {
  if (!rawParams) return DEFAULT_KDF_PARAMS;
  if (typeof rawParams === "string") return JSON.parse(rawParams);
  return rawParams;
}

async function encryptBuffer(plainBuffer, password) {
  if (!Buffer.isBuffer(plainBuffer) || plainBuffer.length === 0) {
    throw new AppError("Document file cannot be empty", 400);
  }
  if (typeof password !== "string" || password.length < 8) {
    throw new AppError("Document password must be at least 8 characters", 400);
  }

  const salt = crypto.randomBytes(SALT_LENGTH);
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = await scryptAsync(password, salt, KEY_LENGTH, DEFAULT_KDF_PARAMS);

  try {
    const cipher = crypto.createCipheriv(ENCRYPTION_ALG, key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(plainBuffer),
      cipher.final()
    ]);
    const authTag = cipher.getAuthTag();

    return {
      ciphertext,
      encryptionAlg: ENCRYPTION_ALG,
      kdfAlg: KDF_ALG,
      kdfSalt: salt.toString("hex"),
      kdfParams: DEFAULT_KDF_PARAMS,
      iv: iv.toString("hex"),
      authTag: authTag.toString("hex"),
      plaintextSha256: sha256(plainBuffer)
    };
  } finally {
    key.fill(0);
  }
}

async function decryptBuffer(ciphertext, password, meta) {
  if (!Buffer.isBuffer(ciphertext) || ciphertext.length === 0) {
    throw new AppError("Encrypted file is empty or corrupted", 500);
  }
  if (typeof password !== "string" || !password) {
    throw new AppError("Document password is required", 400);
  }

  const salt = Buffer.from(meta.kdfSalt, "hex");
  const iv = Buffer.from(meta.iv, "hex");
  const authTag = Buffer.from(meta.authTag, "hex");
  const kdfParams = parseKdfParams(meta.kdfParams);

  const key = await scryptAsync(password, salt, KEY_LENGTH, kdfParams);

  try {
    const decipher = crypto.createDecipheriv(
      meta.encryptionAlg || ENCRYPTION_ALG,
      key,
      iv
    );
    decipher.setAuthTag(authTag);

    const plainBuffer = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final()
    ]);

    // Extra integrity check against stored SHA-256 fingerprint
    if (meta.plaintextSha256 && sha256(plainBuffer) !== meta.plaintextSha256) {
      throw new AppError("Document integrity check failed", 500);
    }

    return plainBuffer;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError("Invalid password or corrupted document", 401);
  } finally {
    key.fill(0);
  }
}

module.exports = {
  ENCRYPTION_ALG,
  KDF_ALG,
  DEFAULT_KDF_PARAMS,
  sha256,
  encryptBuffer,
  decryptBuffer
};
