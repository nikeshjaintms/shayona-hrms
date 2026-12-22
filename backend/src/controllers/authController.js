const UserModel = require("../models/UserModel");
const authService = require("../services/authService");
const { asyncHandler } = require("../utils/asyncHandler");
const {
  AUTH_COOKIE_NAME,
  signAuthToken,
  revokeAuthToken,
  extractTokenFromRequest,
  getCookieOptions,
  getSessionCookieOptions
} = require("../utils/authToken");
const { sendSuccess } = require("../utils/response");

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const publicUser = await authService.authenticateCredentials(email, password);
  const storedUser = await UserModel.findById(publicUser.id);
  const token = signAuthToken({
    ...publicUser,
    tokenVersion: storedUser?.tokenVersion || 0
  });

  res.cookie(AUTH_COOKIE_NAME, token, getSessionCookieOptions());

  return sendSuccess(res, {
    message: "Login successful",
    user: publicUser
  });
});

function logout(req, res) {
  const token = extractTokenFromRequest(req);
  if (token) {
    revokeAuthToken(token);
  }

  res.clearCookie(AUTH_COOKIE_NAME, getCookieOptions());

  return sendSuccess(res, {
    message: "Logged out successfully"
  });
}

function me(req, res) {
  return sendSuccess(res, { user: req.user });
}

const getProfile = asyncHandler(async (req, res) => {
  const profile = await authService.getProfile(req.user.id);
  return sendSuccess(res, profile);
});

const updateProfile = asyncHandler(async (req, res) => {
  const profile = await authService.updateProfile(
    req.user.id,
    req.validatedProfile
  );
  return sendSuccess(res, {
    message: "Profile updated successfully",
    ...profile
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const updatedUser = await authService.changePassword(
    req.user.id,
    req.validatedPasswordChange
  );
  const oldToken = extractTokenFromRequest(req);
  if (oldToken) {
    revokeAuthToken(oldToken);
  }
  const freshToken = signAuthToken(updatedUser);
  res.cookie(AUTH_COOKIE_NAME, freshToken, getSessionCookieOptions());
  return sendSuccess(res, {
    message: "Password updated successfully"
  });
});

module.exports = {
  login,
  logout,
  me,
  getProfile,
  updateProfile,
  changePassword
};
