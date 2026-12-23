const express = require("express");
const { ACTIONS, SUBJECTS } = require("../ability/abilityConstants");
const departmentController = require("../controllers/departmentController");
const { authorize } = require("../middlewares/abilityMiddleware");
const { requireAuth } = require("../middlewares/authMiddleware");
const {
  validateAssignEmployeesBody,
  validateDepartmentBody,
  validatePositiveIntParam
} = require("../middlewares/validateMiddleware");

const router = express.Router();

const canReadDepartment = authorize(ACTIONS.READ, SUBJECTS.DEPARTMENT);
const canCreateDepartment = authorize(ACTIONS.CREATE, SUBJECTS.DEPARTMENT);
const canUpdateDepartment = authorize(ACTIONS.UPDATE, SUBJECTS.DEPARTMENT);
const canDeleteDepartment = authorize(ACTIONS.DELETE, SUBJECTS.DEPARTMENT);
const canAssignDepartment = authorize(ACTIONS.ASSIGN, SUBJECTS.DEPARTMENT);

router.use(requireAuth);

// Department CRUD
router.get("/", canReadDepartment, departmentController.list);
router.get(
  "/:id",
  canReadDepartment,
  validatePositiveIntParam("id"),
  departmentController.getById
);
router.post(
  "/",
  canCreateDepartment,
  validateDepartmentBody,
  departmentController.create
);
router.put(
  "/:id",
  canUpdateDepartment,
  validatePositiveIntParam("id"),
  validateDepartmentBody,
  departmentController.update
);
router.delete(
  "/:id",
  canDeleteDepartment,
  validatePositiveIntParam("id"),
  departmentController.remove
);

// Department employees
router.get(
  "/:id/employees",
  canReadDepartment,
  validatePositiveIntParam("id"),
  departmentController.listEmployees
);
router.post(
  "/:id/employees",
  canAssignDepartment,
  validatePositiveIntParam("id"),
  validateAssignEmployeesBody,
  departmentController.assignEmployees
);
router.post(
  "/:id/assign-employees",
  canAssignDepartment,
  validatePositiveIntParam("id"),
  validateAssignEmployeesBody,
  departmentController.assignEmployees
);
router.delete(
  "/:id/employees/:employeeId",
  canAssignDepartment,
  validatePositiveIntParam("id"),
  validatePositiveIntParam("employeeId"),
  departmentController.removeEmployee
);

module.exports = router;
