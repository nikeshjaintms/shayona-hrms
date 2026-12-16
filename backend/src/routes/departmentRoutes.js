const express = require("express");
const departmentController = require("../controllers/departmentController");
const { requireAuth, requireRole } = require("../middlewares/authMiddleware");
const {
  validateAssignEmployeesBody,
  validateDepartmentBody,
  validatePositiveIntParam
} = require("../middlewares/validateMiddleware");

const router = express.Router();

const requireAdminOrHr = requireRole("admin", "hr");

router.use(requireAuth);

// Department CRUD
router.get("/", departmentController.list);
router.get(
  "/:id",
  validatePositiveIntParam("id"),
  departmentController.getById
);
router.post(
  "/",
  requireAdminOrHr,
  validateDepartmentBody,
  departmentController.create
);
router.put(
  "/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  validateDepartmentBody,
  departmentController.update
);
router.delete(
  "/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  departmentController.remove
);

// Department employees
router.get(
  "/:id/employees",
  validatePositiveIntParam("id"),
  departmentController.listEmployees
);
router.post(
  "/:id/employees",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  validateAssignEmployeesBody,
  departmentController.assignEmployees
);
router.post(
  "/:id/assign-employees",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  validateAssignEmployeesBody,
  departmentController.assignEmployees
);
router.delete(
  "/:id/employees/:employeeId",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  validatePositiveIntParam("employeeId"),
  departmentController.removeEmployee
);

module.exports = router;
