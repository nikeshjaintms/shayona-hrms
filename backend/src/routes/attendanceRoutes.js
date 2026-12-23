const express = require("express");
const { ACTIONS, SUBJECTS } = require("../ability/abilityConstants");
const attendanceController = require("../controllers/attendanceController");
const { authorize } = require("../middlewares/abilityMiddleware");
const { requireAuth } = require("../middlewares/authMiddleware");
const {
  handleAttendanceCsvUpload,
  handleAttendanceWorkbookUpload
} = require("../middlewares/attendanceUploadMiddleware");

const router = express.Router();

const canReadAttendance = authorize(ACTIONS.READ, SUBJECTS.ATTENDANCE);
const canCreateAttendance = authorize(ACTIONS.CREATE, SUBJECTS.ATTENDANCE);
const canUpdateAttendance = authorize(ACTIONS.UPDATE, SUBJECTS.ATTENDANCE);
const canDeleteAttendance = authorize(ACTIONS.DELETE, SUBJECTS.ATTENDANCE);
const canImportAttendance = authorize(ACTIONS.IMPORT, SUBJECTS.ATTENDANCE);
const canExportAttendance = authorize(ACTIONS.EXPORT, SUBJECTS.ATTENDANCE);

router.use(requireAuth);
// Scoped strictly to the signed-in user's own linked employee record
router.get("/me", attendanceController.getMyAttendance);
router.get("/", canReadAttendance, attendanceController.list);
router.get("/punches", canReadAttendance, attendanceController.listPunches);
router.patch(
  "/punches/:punchId",
  canUpdateAttendance,
  attendanceController.updatePunch
);
router.delete(
  "/punches/pair",
  canDeleteAttendance,
  attendanceController.deletePunchPair
);
router.delete(
  "/punches",
  canDeleteAttendance,
  attendanceController.deletePunches
);
router.delete(
  "/punches/:punchId",
  canDeleteAttendance,
  attendanceController.deletePunch
);
router.get(
  "/template",
  canExportAttendance,
  attendanceController.downloadWorkbook
);
router.get(
  "/periodic-report/pdf",
  canExportAttendance,
  attendanceController.downloadPeriodicReportPdf
);
router.post(
  "/import",
  canImportAttendance,
  handleAttendanceCsvUpload,
  attendanceController.importCsv
);
router.post(
  "/import-workbook",
  canImportAttendance,
  handleAttendanceWorkbookUpload,
  attendanceController.importWorkbook
);
router.post("/manual", canCreateAttendance, attendanceController.createManual);

module.exports = router;
