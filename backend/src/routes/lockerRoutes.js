const express = require("express");
const lockerController = require("../controllers/lockerController");
const { requireAuth, requireRole } = require("../middlewares/authMiddleware");
const { handleLockerUpload } = require("../middlewares/lockerUploadMiddleware");
const { lockerUnlockLimiter } = require("../middlewares/rateLimitMiddleware");

const router = express.Router();

router.use(requireAuth);

// Mini-blockchain integrity check (Admin/HR)
router.get(
  "/audit/verify",
  requireRole("admin", "hr"),
  lockerController.verifyAudit
);

router.get("/documents", lockerController.list);
router.post("/documents", handleLockerUpload, lockerController.upload);
router.patch("/documents/:id", lockerController.updateMetadata);
router.post(
  "/documents/:id/unlock",
  lockerUnlockLimiter,
  lockerController.unlock
);
router.post(
  "/documents/:id/change-password",
  lockerUnlockLimiter,
  lockerController.changePassword
);
router.delete("/documents/:id", lockerController.remove);
router.get("/documents/:id/logs", lockerController.logs);

module.exports = router;
