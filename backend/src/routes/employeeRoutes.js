const express = require("express");
const { ACTIONS, SUBJECTS } = require("../ability/abilityConstants");
const employeeController = require("../controllers/employeeController");
const { authorize } = require("../middlewares/abilityMiddleware");
const { requireAuth } = require("../middlewares/authMiddleware");
const {
  handleEmployeePhotoUpload,
  handleEmployeeWorkbookUpload
} = require("../middlewares/uploadMiddleware");
const {
  validateBulkDeleteBody,
  validateEmployeeBody,
  validatePositiveIntParam
} = require("../middlewares/validateMiddleware");

const router = express.Router();

const canReadEmployee = authorize(ACTIONS.READ, SUBJECTS.EMPLOYEE);
const canCreateEmployee = authorize(ACTIONS.CREATE, SUBJECTS.EMPLOYEE);
const canUpdateEmployee = authorize(ACTIONS.UPDATE, SUBJECTS.EMPLOYEE);
const canDeleteEmployee = authorize(ACTIONS.DELETE, SUBJECTS.EMPLOYEE);
const canImportEmployee = authorize(ACTIONS.IMPORT, SUBJECTS.EMPLOYEE);
const canExportEmployee = authorize(ACTIONS.EXPORT, SUBJECTS.EMPLOYEE);

router.use(requireAuth);

router.get("/", canReadEmployee, employeeController.list);
// Safe read-only active dropdown options (code/name/label only, no CRUD or private contact data)
router.get("/master-options", employeeController.masterOptions);
router.get(
  "/template",
  canExportEmployee,
  employeeController.downloadTemplateWorkbook
);
router.post(
  "/",
  canCreateEmployee,
  handleEmployeePhotoUpload,
  validateEmployeeBody,
  employeeController.create
);
router.post(
  "/bulk-delete",
  canDeleteEmployee,
  validateBulkDeleteBody,
  employeeController.bulkDelete
);
router.post("/import", canImportEmployee, employeeController.importCsv);
router.post(
  "/import-workbook",
  canImportEmployee,
  handleEmployeeWorkbookUpload,
  employeeController.importWorkbook
);
router.post(
  "/import-errors-workbook",
  canImportEmployee,
  employeeController.downloadImportErrorsWorkbook
);

router.get(
  "/:id",
  canReadEmployee,
  validatePositiveIntParam("id"),
  employeeController.getById
);
router.put(
  "/:id",
  canUpdateEmployee,
  validatePositiveIntParam("id"),
  handleEmployeePhotoUpload,
  validateEmployeeBody,
  employeeController.update
);
router.delete(
  "/:id",
  canDeleteEmployee,
  validatePositiveIntParam("id"),
  employeeController.remove
);

module.exports = router;
