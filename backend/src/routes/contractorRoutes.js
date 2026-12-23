const express = require("express");
const { ACTIONS, SUBJECTS } = require("../ability/abilityConstants");
const contractorController = require("../controllers/contractorController");
const { authorize } = require("../middlewares/abilityMiddleware");
const { requireAuth } = require("../middlewares/authMiddleware");
const {
  validateAssignEmployeesBody,
  validateContractorBody,
  validatePositiveIntParam
} = require("../middlewares/validateMiddleware");

const router = express.Router();

const canReadContractor = authorize(ACTIONS.READ, SUBJECTS.CONTRACTOR);
const canCreateContractor = authorize(ACTIONS.CREATE, SUBJECTS.CONTRACTOR);
const canUpdateContractor = authorize(ACTIONS.UPDATE, SUBJECTS.CONTRACTOR);
const canDeleteContractor = authorize(ACTIONS.DELETE, SUBJECTS.CONTRACTOR);
const canAssignContractor = authorize(ACTIONS.ASSIGN, SUBJECTS.CONTRACTOR);

router.use(requireAuth);

router.get("/", canReadContractor, contractorController.list);
router.post(
  "/",
  canCreateContractor,
  validateContractorBody,
  contractorController.create
);

router.get(
  "/:id/employees",
  canReadContractor,
  validatePositiveIntParam("id"),
  contractorController.listEmployees
);
router.post(
  "/:id/employees",
  canAssignContractor,
  validatePositiveIntParam("id"),
  validateAssignEmployeesBody,
  contractorController.assignEmployees
);
router.delete(
  "/:id/employees/:employeeId",
  canAssignContractor,
  validatePositiveIntParam("id"),
  validatePositiveIntParam("employeeId"),
  contractorController.removeEmployee
);

router.get(
  "/:id",
  canReadContractor,
  validatePositiveIntParam("id"),
  contractorController.getById
);
router.put(
  "/:id",
  canUpdateContractor,
  validatePositiveIntParam("id"),
  validateContractorBody,
  contractorController.update
);
router.delete(
  "/:id",
  canDeleteContractor,
  validatePositiveIntParam("id"),
  contractorController.remove
);

module.exports = router;
