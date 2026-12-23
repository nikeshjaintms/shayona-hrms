const UserModel = require("../models/UserModel");
const abilityService = require("../services/abilityService");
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
  const { roles, rules } =
    await abilityService.getUserAbilityPayload(publicUser);

  res.cookie(AUTH_COOKIE_NAME, token, getSessionCookieOptions());

  return sendSuccess(res, {
    message: "Login successful",
    user: publicUser,
    roles,
    rules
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

const me = asyncHandler(async (req, res) => {
  const { roles, rules } = await abilityService.getUserAbilityPayload(req.user);
  return sendSuccess(res, { user: req.user, roles, rules });
});

const getPermissions = asyncHandler(async (req, res) => {
  const { roles, permissions, rules } =
    await abilityService.getUserAbilityPayload(req.user);
  return sendSuccess(res, { roles, permissions, rules });
});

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
  getPermissions,
  getProfile,
  updateProfile,
  changePassword
};
