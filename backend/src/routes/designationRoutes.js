const express = require("express");
const designationController = require("../controllers/designationController");
const { requireAuth, requireRole } = require("../middlewares/authMiddleware");
const {
  validateAssignEmployeesBody,
  validateDesignationBody,
  validatePositiveIntParam
} = require("../middlewares/validateMiddleware");

const router = express.Router();

const requireAdminOrHr = requireRole("admin", "hr");

router.use(requireAuth);

// Designation CRUD
router.get("/", designationController.list);
router.get(
  "/:id",
  validatePositiveIntParam("id"),
  designationController.getById
);
router.post(
  "/",
  requireAdminOrHr,
  validateDesignationBody,
  designationController.create
);
router.put(
  "/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  validateDesignationBody,
  designationController.update
);
router.delete(
  "/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  designationController.remove
);

// Designation employees
router.get(
  "/:id/employees",
  validatePositiveIntParam("id"),
  designationController.listEmployees
);
router.post(
  "/:id/employees",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  validateAssignEmployeesBody,
  designationController.assignEmployees
);
router.post(
  "/:id/assign-employees",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  validateAssignEmployeesBody,
  designationController.assignEmployees
);
router.delete(
  "/:id/employees/:employeeId",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  validatePositiveIntParam("employeeId"),
  designationController.removeEmployee
);

module.exports = router;
