const express = require("express");
const { ACTIONS, SUBJECTS } = require("../ability/abilityConstants");
const salaryController = require("../controllers/salaryController");
const { authorize } = require("../middlewares/abilityMiddleware");
const { requireAuth } = require("../middlewares/authMiddleware");
const {
  validatePositiveIntParam,
  validateSalaryBody
} = require("../middlewares/validateMiddleware");

const router = express.Router();

const canReadSalary = authorize(ACTIONS.READ, SUBJECTS.SALARY);
const canCreateSalary = authorize(ACTIONS.CREATE, SUBJECTS.SALARY);
const canUpdateSalary = authorize(ACTIONS.UPDATE, SUBJECTS.SALARY);
const canDeleteSalary = authorize(ACTIONS.DELETE, SUBJECTS.SALARY);
const canExportSalary = authorize(ACTIONS.EXPORT, SUBJECTS.SALARY);

router.use(requireAuth);

router.get("/", canReadSalary, salaryController.list);
router.get("/calculate", canReadSalary, salaryController.calculate);
router.get("/transfers", canReadSalary, salaryController.listTransfers);
router.post("/transfers", canCreateSalary, salaryController.transferMonth);
router.delete(
  "/transfers/:id",
  canDeleteSalary,
  validatePositiveIntParam("id"),
  salaryController.removeTransfer
);
router.get("/bonuses", canReadSalary, salaryController.listBonuses);
router.get("/bonuses/history", canReadSalary, salaryController.getBonusHistory);
router.post("/bonuses", canCreateSalary, salaryController.createBonus);
router.delete(
  "/bonuses/:id",
  canDeleteSalary,
  validatePositiveIntParam("id"),
  salaryController.removeBonus
);
router.get("/increments", canReadSalary, salaryController.listIncrements);
router.get(
  "/increments/history",
  canReadSalary,
  salaryController.getIncrementHistory
);
router.post("/increments", canCreateSalary, salaryController.createIncrement);
router.delete(
  "/increments/:id",
  canDeleteSalary,
  validatePositiveIntParam("id"),
  salaryController.removeIncrement
);
router.get("/slip", canReadSalary, salaryController.getSalarySlip);
router.get(
  "/slip/pdf",
  canExportSalary,
  salaryController.downloadSalarySlipPdf
);
router.get(
  "/slip/monthly-pdf",
  canExportSalary,
  salaryController.downloadMonthlySalarySlipsPdf
);
router.get(
  "/report/excel",
  canExportSalary,
  salaryController.downloadFullSalaryExcelReport
);
router.get(
  "/report/monthly-excel",
  canExportSalary,
  salaryController.downloadMonthlySalaryExcelReport
);
router.get(
  "/:id",
  canReadSalary,
  validatePositiveIntParam("id"),
  salaryController.getById
);
router.post("/", canCreateSalary, validateSalaryBody, salaryController.create);
router.put(
  "/:id",
  canUpdateSalary,
  validatePositiveIntParam("id"),
  validateSalaryBody,
  salaryController.update
);
router.delete(
  "/:id",
  canDeleteSalary,
  validatePositiveIntParam("id"),
  salaryController.remove
);

module.exports = router;
