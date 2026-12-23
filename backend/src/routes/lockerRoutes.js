const express = require("express");
const { ACTIONS, SUBJECTS } = require("../ability/abilityConstants");
const lockerController = require("../controllers/lockerController");
const { authorize } = require("../middlewares/abilityMiddleware");
const { requireAuth } = require("../middlewares/authMiddleware");
const { handleLockerUpload } = require("../middlewares/lockerUploadMiddleware");
const { lockerUnlockLimiter } = require("../middlewares/rateLimitMiddleware");

const router = express.Router();

const canReadLocker = authorize(ACTIONS.READ, SUBJECTS.LOCKER);
const canCreateLocker = authorize(ACTIONS.CREATE, SUBJECTS.LOCKER);
const canUpdateLocker = authorize(ACTIONS.UPDATE, SUBJECTS.LOCKER);
const canDeleteLocker = authorize(ACTIONS.DELETE, SUBJECTS.LOCKER);
const canVerifyLocker = authorize(ACTIONS.VERIFY, SUBJECTS.LOCKER);

router.use(requireAuth);

// Mini-blockchain integrity check
router.get("/audit/verify", canVerifyLocker, lockerController.verifyAudit);

// Email OTP verification before document upload
router.post(
  "/email/send-otp",
  canCreateLocker,
  lockerUnlockLimiter,
  lockerController.sendUploadOtp
);
router.post(
  "/email/verify-otp",
  canCreateLocker,
  lockerUnlockLimiter,
  lockerController.verifyUploadOtp
);

router.get("/documents", canReadLocker, lockerController.list);
router.post(
  "/documents",
  canCreateLocker,
  handleLockerUpload,
  lockerController.upload
);
router.patch(
  "/documents/:id",
  canUpdateLocker,
  lockerController.updateMetadata
);
router.post(
  "/documents/:id/unlock",
  canReadLocker,
  lockerUnlockLimiter,
  lockerController.unlock
);
router.post(
  "/documents/:id/send-recovery",
  canReadLocker,
  lockerUnlockLimiter,
  lockerController.resendRecovery
);
router.post(
  "/documents/:id/change-password/send-otp",
  canUpdateLocker,
  lockerUnlockLimiter,
  lockerController.sendChangePasswordOtp
);
router.post(
  "/documents/:id/change-password",
  canUpdateLocker,
  lockerUnlockLimiter,
  lockerController.changePassword
);
router.delete("/documents/:id", canDeleteLocker, lockerController.remove);
router.get("/documents/:id/logs", canReadLocker, lockerController.logs);

module.exports = router;
