const express = require("express");
const employeeController = require("../controllers/employeeController");
const { requireAuth, requireRole } = require("../middlewares/authMiddleware");
const {
  handleEmployeePhotoUpload
} = require("../middlewares/uploadMiddleware");
const {
  validateBulkDeleteBody,
  validateEmployeeBody,
  validatePositiveIntParam
} = require("../middlewares/validateMiddleware");

const router = express.Router();
const requireAdminOrHr = requireRole("admin", "hr");

router.use(requireAuth);

router.get("/", employeeController.list);
router.get("/master-options", employeeController.masterOptions);
router.post(
  "/",
  requireAdminOrHr,
  handleEmployeePhotoUpload,
  validateEmployeeBody,
  employeeController.create
);
router.post(
  "/bulk-delete",
  requireAdminOrHr,
  validateBulkDeleteBody,
  employeeController.bulkDelete
);
router.post("/import", requireAdminOrHr, employeeController.importCsv);

router.get("/:id", validatePositiveIntParam("id"), employeeController.getById);
router.put(
  "/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  handleEmployeePhotoUpload,
  validateEmployeeBody,
  employeeController.update
);
router.delete(
  "/:id",
  requireAdminOrHr,
  validatePositiveIntParam("id"),
  employeeController.remove
);

module.exports = router;
