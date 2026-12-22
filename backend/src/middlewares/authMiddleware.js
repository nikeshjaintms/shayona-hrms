const UserModel = require("../models/UserModel");
const authService = require("../services/authService");
const { AppError } = require("../utils/AppError");
const { asyncHandler } = require("../utils/asyncHandler");
const {
  extractTokenFromRequest,
  verifyAuthToken
} = require("../utils/authToken");

const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractTokenFromRequest(req);
  if (!token) {
    throw new AppError("Authentication required", 401);
  }

  const decoded = verifyAuthToken(token);
  if (!decoded?.sub) {
    throw new AppError("Invalid or expired session", 401);
  }

  const user = await UserModel.findById(decoded.sub);
  if (!user || !user.isActive) {
    throw new AppError("Account not found or inactive", 401);
  }

  if (Number(decoded.tv || 0) !== Number(user.tokenVersion || 0)) {
    throw new AppError("Session expired. Please sign in again.", 401);
  }

  req.user = authService.toPublicUser(user);
  req.authToken = token;
  next();
});

function requireRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map((role) =>
    String(role).toLowerCase()
  );

  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError("Authentication required", 401));
    }

    const userRole = String(req.user.role || "").toLowerCase();
    if (!normalizedAllowed.includes(userRole)) {
      return next(
        new AppError("You do not have permission to perform this action", 403)
      );
    }

    return next();
  };
}

module.exports = { requireAuth, requireRole };
