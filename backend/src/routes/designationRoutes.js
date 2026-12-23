const express = require("express");
const { ACTIONS, SUBJECTS } = require("../ability/abilityConstants");
const designationController = require("../controllers/designationController");
const { authorize } = require("../middlewares/abilityMiddleware");
const { requireAuth } = require("../middlewares/authMiddleware");
const {
  validateAssignEmployeesBody,
  validateDesignationBody,
  validatePositiveIntParam
} = require("../middlewares/validateMiddleware");

const router = express.Router();

const canReadDesignation = authorize(ACTIONS.READ, SUBJECTS.DESIGNATION);
const canCreateDesignation = authorize(ACTIONS.CREATE, SUBJECTS.DESIGNATION);
const canUpdateDesignation = authorize(ACTIONS.UPDATE, SUBJECTS.DESIGNATION);
const canDeleteDesignation = authorize(ACTIONS.DELETE, SUBJECTS.DESIGNATION);
const canAssignDesignation = authorize(ACTIONS.ASSIGN, SUBJECTS.DESIGNATION);

router.use(requireAuth);

// Designation CRUD
router.get("/", canReadDesignation, designationController.list);
router.get(
  "/:id",
  canReadDesignation,
  validatePositiveIntParam("id"),
  designationController.getById
);
router.post(
  "/",
  canCreateDesignation,
  validateDesignationBody,
  designationController.create
);
router.put(
  "/:id",
  canUpdateDesignation,
  validatePositiveIntParam("id"),
  validateDesignationBody,
  designationController.update
);
router.delete(
  "/:id",
  canDeleteDesignation,
  validatePositiveIntParam("id"),
  designationController.remove
);

// Designation employees
router.get(
  "/:id/employees",
  canReadDesignation,
  validatePositiveIntParam("id"),
  designationController.listEmployees
);
router.post(
  "/:id/employees",
  canAssignDesignation,
  validatePositiveIntParam("id"),
  validateAssignEmployeesBody,
  designationController.assignEmployees
);
router.post(
  "/:id/assign-employees",
  canAssignDesignation,
  validatePositiveIntParam("id"),
  validateAssignEmployeesBody,
  designationController.assignEmployees
);
router.delete(
  "/:id/employees/:employeeId",
  canAssignDesignation,
  validatePositiveIntParam("id"),
  validatePositiveIntParam("employeeId"),
  designationController.removeEmployee
);

module.exports = router;
