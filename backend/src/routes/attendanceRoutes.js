const express = require("express");
const attendanceController = require("../controllers/attendanceController");
const { requireAuth, requireRole } = require("../middlewares/authMiddleware");
const {
  handleAttendanceCsvUpload,
  handleAttendanceWorkbookUpload
} = require("../middlewares/attendanceUploadMiddleware");

const router = express.Router();
const requireAdminOrHr = requireRole("admin", "hr");

router.use(requireAuth);
router.get("/", requireAdminOrHr, attendanceController.list);
router.get("/punches", requireAdminOrHr, attendanceController.listPunches);
router.patch(
  "/punches/:punchId",
  requireAdminOrHr,
  attendanceController.updatePunch
);
router.delete(
  "/punches/pair",
  requireAdminOrHr,
  attendanceController.deletePunchPair
);
router.delete("/punches", requireAdminOrHr, attendanceController.deletePunches);
router.delete(
  "/punches/:punchId",
  requireAdminOrHr,
  attendanceController.deletePunch
);
router.get(
  "/template",
  requireAdminOrHr,
  attendanceController.downloadWorkbook
);
router.get(
  "/periodic-report/pdf",
  requireAdminOrHr,
  attendanceController.downloadPeriodicReportPdf
);
router.post(
  "/import",
  requireAdminOrHr,
  handleAttendanceCsvUpload,
  attendanceController.importCsv
);
router.post(
  "/import-workbook",
  requireAdminOrHr,
  handleAttendanceWorkbookUpload,
  attendanceController.importWorkbook
);
router.post("/manual", requireAdminOrHr, attendanceController.createManual);

module.exports = router;
