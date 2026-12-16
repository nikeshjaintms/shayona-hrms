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
  const token = signAuthToken(publicUser);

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

module.exports = {
  login,
  logout,
  me
};
