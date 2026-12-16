const express = require("express");
const authController = require("../controllers/authController");
const { requireAuth } = require("../middlewares/authMiddleware");
const { loginLimiter } = require("../middlewares/rateLimitMiddleware");
const { validateLoginPayload } = require("../middlewares/validateMiddleware");

const router = express.Router();

router.post("/login", loginLimiter, validateLoginPayload, authController.login);
router.post("/logout", authController.logout);
router.get("/me", requireAuth, authController.me);

module.exports = router;
