const jwt = require("jsonwebtoken");
const { getPool } = require("../config/db");
const { env } = require("../config/env");
const { AppError } = require("../utils/AppError");
const { sendLockerOtpEmail } = require("../utils/mailer");
const {
  generateOtp,
  hashSecret,
  maskEmail,
  timingSafeEqualHex
} = require("../utils/recoveryCrypto");

const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const MAX_OTP_ATTEMPTS = 5;
const VERIFICATION_TOKEN_EXPIRY = "20m";

function normalizeEmail(email) {
  return String(email || "")
    .trim()
    .toLowerCase();
}

async function createAndSendOtp({
  userId,
  documentId = null,
  email,
  purpose,
  documentTitle = ""
}) {
  const cleanEmail = normalizeEmail(email);
  const otp = generateOtp();
  const otpHash = hashSecret(otp);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
  const pool = getPool();

  // Expire any previous unverified/unused OTPs for same user/doc/purpose
  if (documentId) {
    await pool.query(
      `UPDATE locker_email_otps
       SET used_at = NOW()
       WHERE user_id = ? AND document_id = ? AND purpose = ? AND used_at IS NULL`,
      [Number(userId), Number(documentId), purpose]
    );
  } else {
    await pool.query(
      `UPDATE locker_email_otps
       SET used_at = NOW()
       WHERE user_id = ? AND LOWER(email) = ? AND purpose = ? AND used_at IS NULL`,
      [Number(userId), cleanEmail, purpose]
    );
  }

  await pool.query(
    `INSERT INTO locker_email_otps
       (user_id, document_id, email, purpose, otp_hash, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      Number(userId),
      documentId ? Number(documentId) : null,
      cleanEmail,
      purpose,
      otpHash,
      expiresAt
    ]
  );

  const delivery = await sendLockerOtpEmail({
    to: cleanEmail,
    otp,
    purpose,
    documentTitle
  });

  return {
    emailMasked: maskEmail(cleanEmail),
    expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
    deliveryMode: delivery.mode
  };
}

async function sendUploadEmailOtp({ userId, email }) {
  return createAndSendOtp({
    userId,
    email,
    purpose: "upload_verify"
  });
}

async function verifyUploadEmailOtp({ userId, email, otp }) {
  const cleanEmail = normalizeEmail(email);
  const pool = getPool();

  const [rows] = await pool.query(
    `SELECT id, otp_hash, attempts, expires_at, verified_at, used_at
     FROM locker_email_otps
     WHERE user_id = ?
       AND LOWER(email) = ?
       AND purpose = 'upload_verify'
       AND used_at IS NULL
     ORDER BY id DESC
     LIMIT 1`,
    [Number(userId), cleanEmail]
  );

  const record = rows[0];
  if (!record) {
    throw new AppError("Please request a new OTP first.", 400);
  }
  if (new Date(record.expires_at).getTime() <= Date.now()) {
    throw new AppError("OTP has expired. Please request a new OTP.", 400);
  }
  if (Number(record.attempts || 0) >= MAX_OTP_ATTEMPTS) {
    throw new AppError(
      "Too many invalid OTP attempts. Please request a new OTP.",
      429
    );
  }

  const matches = timingSafeEqualHex(
    hashSecret(String(otp).trim().toUpperCase()),
    record.otp_hash
  );
  if (!matches) {
    await pool.query(
      "UPDATE locker_email_otps SET attempts = attempts + 1 WHERE id = ?",
      [record.id]
    );
    const remaining = Math.max(
      0,
      MAX_OTP_ATTEMPTS - (Number(record.attempts) + 1)
    );
    throw new AppError(
      remaining > 0
        ? `Invalid OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
        : "Too many invalid OTP attempts. Please request a new OTP.",
      400
    );
  }

  await pool.query(
    "UPDATE locker_email_otps SET verified_at = NOW(), used_at = NOW() WHERE id = ?",
    [record.id]
  );

  const emailVerificationToken = jwt.sign(
    {
      sub: String(userId),
      email: cleanEmail,
      purpose: "locker_upload_email"
    },
    env.jwt.secret,
    { expiresIn: VERIFICATION_TOKEN_EXPIRY }
  );

  return {
    verified: true,
    email: cleanEmail,
    emailVerificationToken
  };
}

function verifyUploadEmailToken({ userId, email, token }) {
  const cleanEmail = normalizeEmail(email);
  if (!token) {
    throw new AppError(
      "Please verify your email with OTP before uploading.",
      400
    );
  }

  try {
    const decoded = jwt.verify(token, env.jwt.secret);
    if (
      decoded.purpose !== "locker_upload_email" ||
      String(decoded.sub) !== String(userId) ||
      normalizeEmail(decoded.email) !== cleanEmail
    ) {
      throw new AppError(
        "Email verification token does not match this email.",
        400
      );
    }
    return true;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      "Email verification expired. Please verify your email with OTP again.",
      400
    );
  }
}

async function sendChangePasswordOtp({ doc, userId }) {
  if (!doc.ownerEmail) {
    throw new AppError("No verified email is linked to this document.", 400);
  }
  return createAndSendOtp({
    userId,
    documentId: doc.id,
    email: doc.ownerEmail,
    purpose: "change_password",
    documentTitle: doc.title
  });
}

async function consumeChangePasswordOtp({ doc, userId, otp }) {
  if (!otp || !String(otp).trim()) {
    throw new AppError("Email OTP is required to change the password.", 400);
  }
  const pool = getPool();

  const [rows] = await pool.query(
    `SELECT id, otp_hash, attempts, expires_at
     FROM locker_email_otps
     WHERE user_id = ?
       AND document_id = ?
       AND purpose = 'change_password'
       AND used_at IS NULL
     ORDER BY id DESC
     LIMIT 1`,
    [Number(userId), Number(doc.id)]
  );

  const record = rows[0];
  if (!record) {
    throw new AppError("Please request an email OTP first.", 400);
  }
  if (new Date(record.expires_at).getTime() <= Date.now()) {
    throw new AppError("OTP has expired. Please request a new OTP.", 400);
  }
  if (Number(record.attempts || 0) >= MAX_OTP_ATTEMPTS) {
    throw new AppError(
      "Too many invalid OTP attempts. Please request a new OTP.",
      429
    );
  }

  const matches = timingSafeEqualHex(
    hashSecret(String(otp).trim().toUpperCase()),
    record.otp_hash
  );
  if (!matches) {
    await pool.query(
      "UPDATE locker_email_otps SET attempts = attempts + 1 WHERE id = ?",
      [record.id]
    );
    const remaining = Math.max(
      0,
      MAX_OTP_ATTEMPTS - (Number(record.attempts) + 1)
    );
    throw new AppError(
      remaining > 0
        ? `Invalid OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
        : "Too many invalid OTP attempts. Please request a new OTP.",
      400
    );
  }

  await pool.query(
    "UPDATE locker_email_otps SET verified_at = NOW(), used_at = NOW() WHERE id = ?",
    [record.id]
  );
  return true;
}

module.exports = {
  sendUploadEmailOtp,
  verifyUploadEmailOtp,
  verifyUploadEmailToken,
  sendChangePasswordOtp,
  consumeChangePasswordOtp
};
