const express = require("express");
const { ACTIONS, SUBJECTS } = require("../ability/abilityConstants");
const rosterController = require("../controllers/rosterController");
const { authorize } = require("../middlewares/abilityMiddleware");
const { requireAuth } = require("../middlewares/authMiddleware");
const {
  validatePositiveIntParam,
  validateRosterBody
} = require("../middlewares/validateMiddleware");

const router = express.Router();

const canReadRoster = authorize(ACTIONS.READ, SUBJECTS.ROSTER);
const canCreateRoster = authorize(ACTIONS.CREATE, SUBJECTS.ROSTER);
const canDeleteRoster = authorize(ACTIONS.DELETE, SUBJECTS.ROSTER);

router.use(requireAuth);

router.get("/", canReadRoster, rosterController.list);
router.get("/calendar", canReadRoster, rosterController.calendar);
router.get("/matrix", canReadRoster, rosterController.matrix);
router.post("/", canCreateRoster, validateRosterBody, rosterController.upsert);
router.delete("/", canDeleteRoster, rosterController.remove);
router.delete(
  "/:id",
  canDeleteRoster,
  validatePositiveIntParam("id"),
  rosterController.remove
);

module.exports = router;
