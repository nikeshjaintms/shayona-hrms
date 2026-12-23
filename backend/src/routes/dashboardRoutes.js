const express = require("express");
const { attachAbility } = require("../middlewares/abilityMiddleware");
const { requireAuth } = require("../middlewares/authMiddleware");
const dashboardController = require("../controllers/dashboardController");

const router = express.Router();

router.use(requireAuth, attachAbility);
router.get("/summary", dashboardController.getSummary);

module.exports = router;
