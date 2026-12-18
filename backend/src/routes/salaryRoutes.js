const express = require("express");
const salaryController = require("../controllers/salaryController");
const { requireAuth, requireRole } = require("../middlewares/authMiddleware");
const {
  validatePositiveIntParam,
  validateSalaryBody
} = require("../middlewares/validateMiddleware");

const router = express.Router();
const requireAdminOrHr = requireRole("admin", "hr");

router.use(requireAuth, requireAdminOrHr);
router.get("/", salaryController.list);
router.get("/calculate", salaryController.calculate);
router.get("/transfers", salaryController.listTransfers);
router.post("/transfers", requireAdminOrHr, salaryController.transferMonth);
router.delete(
  "/transfers/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  salaryController.removeTransfer
);
router.get("/bonuses", salaryController.listBonuses);
router.get("/bonuses/history", salaryController.getBonusHistory);
router.post("/bonuses", requireAdminOrHr, salaryController.createBonus);
router.delete(
  "/bonuses/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  salaryController.removeBonus
);
router.get("/increments", salaryController.listIncrements);
router.get("/increments/history", salaryController.getIncrementHistory);
router.post("/increments", requireAdminOrHr, salaryController.createIncrement);
router.delete(
  "/increments/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  salaryController.removeIncrement
);
router.get("/slip", salaryController.getSalarySlip);
router.get("/slip/pdf", salaryController.downloadSalarySlipPdf);
router.get("/slip/monthly-pdf", salaryController.downloadMonthlySalarySlipsPdf);
router.get("/report/excel", salaryController.downloadFullSalaryExcelReport);
router.get(
  "/report/monthly-excel",
  salaryController.downloadMonthlySalaryExcelReport
);
router.get("/:id", validatePositiveIntParam("id"), salaryController.getById);
router.post("/", requireAdminOrHr, validateSalaryBody, salaryController.create);
router.put(
  "/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  validateSalaryBody,
  salaryController.update
);
router.delete(
  "/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  salaryController.remove
);

module.exports = router;
