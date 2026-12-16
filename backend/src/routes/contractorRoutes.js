const express = require("express");
const contractorController = require("../controllers/contractorController");
const { requireAuth, requireRole } = require("../middlewares/authMiddleware");
const {
  validateAssignEmployeesBody,
  validateContractorBody,
  validatePositiveIntParam
} = require("../middlewares/validateMiddleware");

const router = express.Router();
const requireAdminOrHr = requireRole("admin", "hr");

router.use(requireAuth);

router.get("/", contractorController.list);
router.post(
  "/",
  requireAdminOrHr,
  validateContractorBody,
  contractorController.create
);

router.get(
  "/:id/employees",
  validatePositiveIntParam("id"),
  contractorController.listEmployees
);
router.post(
  "/:id/employees",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  validateAssignEmployeesBody,
  contractorController.assignEmployees
);
router.delete(
  "/:id/employees/:employeeId",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  validatePositiveIntParam("employeeId"),
  contractorController.removeEmployee
);

router.get(
  "/:id",
  validatePositiveIntParam("id"),
  contractorController.getById
);
router.put(
  "/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  validateContractorBody,
  contractorController.update
);
router.delete(
  "/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  contractorController.remove
);

module.exports = router;
