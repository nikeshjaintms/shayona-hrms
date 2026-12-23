const express = require("express");
const authController = require("../controllers/authController");
const { requireAuth } = require("../middlewares/authMiddleware");
const { loginLimiter } = require("../middlewares/rateLimitMiddleware");
const {
  validateLoginPayload,
  validateProfileUpdatePayload,
  validateChangePasswordPayload
} = require("../middlewares/validateMiddleware");

const router = express.Router();

router.post("/login", loginLimiter, validateLoginPayload, authController.login);
router.post("/logout", authController.logout);
router.get("/me", requireAuth, authController.me);
router.get("/permissions", requireAuth, authController.getPermissions);
router.get("/profile", requireAuth, authController.getProfile);
router.patch(
  "/profile",
  requireAuth,
  validateProfileUpdatePayload,
  authController.updateProfile
);
router.put(
  "/password",
  requireAuth,
  validateChangePasswordPayload,
  authController.changePassword
);

module.exports = router;
