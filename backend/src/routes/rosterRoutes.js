const express = require("express");
const rosterController = require("../controllers/rosterController");
const { requireAuth, requireRole } = require("../middlewares/authMiddleware");
const {
  validatePositiveIntParam,
  validateRosterBody
} = require("../middlewares/validateMiddleware");

const router = express.Router();
const requireAdminOrHr = requireRole("admin", "hr");

router.use(requireAuth);

router.get("/", rosterController.list);
router.get("/calendar", rosterController.calendar);
router.get("/matrix", rosterController.matrix);
router.post("/", requireAdminOrHr, validateRosterBody, rosterController.upsert);
router.delete("/", requireAdminOrHr, rosterController.remove);
router.delete(
  "/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  rosterController.remove
);

module.exports = router;
