const crypto = require("crypto");
const { env } = require("../config/env");

function getWrappingKey() {
  const baseSecret = env.locker.recoverySecret || env.jwt.secret;
  return crypto
    .createHash("sha256")
    .update(`shayona-locker-recovery-key:${baseSecret}`)
    .digest();
}

function wrapRecoveryPassword(password) {
  const key = getWrappingKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(String(password), "utf8"),
    cipher.final()
  ]);
  const authTag = cipher.getAuthTag();
  return [
    iv.toString("base64"),
    authTag.toString("base64"),
    ciphertext.toString("base64")
  ].join(":");
}

function unwrapRecoveryPassword(wrapped) {
  if (!wrapped || typeof wrapped !== "string") return null;
  const parts = wrapped.split(":");
  if (parts.length !== 3) return null;
  const key = getWrappingKey();
  const iv = Buffer.from(parts[0], "base64");
  const authTag = Buffer.from(parts[1], "base64");
  const ciphertext = Buffer.from(parts[2], "base64");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plain.toString("utf8");
}

function generateOtp(length = 6) {
  // Easy-to-type alphanumeric characters (excludes ambiguous 0/O, 1/I/L)
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ";
  const digits = "23456789";
  const all = `${letters}${digits}`;

  const chars = [
    letters[crypto.randomInt(letters.length)],
    letters[crypto.randomInt(letters.length)],
    digits[crypto.randomInt(digits.length)],
    digits[crypto.randomInt(digits.length)]
  ];
  while (chars.length < length) {
    chars.push(all[crypto.randomInt(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function generateRecoveryPassword() {
  // Guaranteed to satisfy strong password policy (14 chars: upper, lower, digit, symbol)
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*-_";
  const all = `${upper}${lower}${digits}${symbols}`;

  const chars = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)]
  ];
  for (let i = chars.length; i < 14; i += 1) {
    chars.push(all[crypto.randomInt(all.length)]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function hashSecret(value) {
  return crypto
    .createHash("sha256")
    .update(String(value || ""))
    .digest("hex");
}

function timingSafeEqualHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

function maskEmail(email) {
  const clean = String(email || "").trim();
  const atIndex = clean.indexOf("@");
  if (atIndex <= 0) return "";
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex);
  if (local.length <= 2) return `${local[0]}***${domain}`;
  return `${local[0]}***${local[local.length - 1]}${domain}`;
}

module.exports = {
  wrapRecoveryPassword,
  unwrapRecoveryPassword,
  generateOtp,
  generateRecoveryPassword,
  hashSecret,
  timingSafeEqualHex,
  maskEmail
};
