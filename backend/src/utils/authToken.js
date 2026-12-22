const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { env } = require("../config/env");

const AUTH_COOKIE_NAME = "shayona_token";
const COOKIE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

// Keeps logged-out token IDs in memory until their JWT expiry passes
const revokedTokens = new Map();

function pruneRevokedTokens() {
  const now = Date.now();
  for (const [jti, expMs] of revokedTokens.entries()) {
    if (expMs <= now) {
      revokedTokens.delete(jti);
    }
  }
}

function signAuthToken(user) {
  const payload = {
    sub: String(user.id),
    email: user.email,
    role: user.role,
    tv: Number(user.tokenVersion || 0),
    jti: crypto.randomUUID()
  };

  return jwt.sign(payload, env.jwt.secret, { expiresIn: env.jwt.expiresIn });
}

function verifyAuthToken(token) {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, env.jwt.secret);
    pruneRevokedTokens();
    if (decoded.jti && revokedTokens.has(decoded.jti)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function revokeAuthToken(token) {
  if (!token) return;
  try {
    const decoded = jwt.verify(token, env.jwt.secret);
    if (decoded?.jti) {
      const expMs = decoded.exp
        ? decoded.exp * 1000
        : Date.now() + COOKIE_MAX_AGE_MS;
      revokedTokens.set(decoded.jti, expMs);
    }
  } catch {
    // Ignore expired or malformed tokens during logout
  }
}

function extractTokenFromRequest(req) {
  return req.cookies?.[AUTH_COOKIE_NAME] || null;
}

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: env.cookie.sameSite,
    secure: env.cookie.secure,
    path: "/"
  };
}

function getSessionCookieOptions() {
  return {
    ...getCookieOptions(),
    maxAge: COOKIE_MAX_AGE_MS
  };
}

module.exports = {
  AUTH_COOKIE_NAME,
  signAuthToken,
  verifyAuthToken,
  revokeAuthToken,
  extractTokenFromRequest,
  getCookieOptions,
  getSessionCookieOptions
};
