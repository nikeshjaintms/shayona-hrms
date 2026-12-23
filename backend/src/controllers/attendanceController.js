const attendanceService = require("../services/attendanceService");
const {
  generatePeriodicAttendanceReportPdf
} = require("../utils/periodicReportPdf");
const { asyncHandler } = require("../utils/asyncHandler");
const { parsePagination } = require("../utils/pagination");
const { sendSuccess } = require("../utils/response");

const WORKBOOK_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const getMyAttendance = asyncHandler(async (req, res) => {
  const result = await attendanceService.getMyAttendance({
    user: req.user,
    month: req.query.month
  });
  return sendSuccess(res, result);
});

const list = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await attendanceService.listAttendance({
    date: req.query.date,
    search: req.query.search,
    limit,
    offset,
    page
  });
  return sendSuccess(res, result);
});

const listPunches = asyncHandler(async (req, res) => {
  const result = await attendanceService.listAttendancePunches({
    employeeId: req.query.employeeId,
    date: req.query.date
  });
  return sendSuccess(res, result);
});

const updatePunch = asyncHandler(async (req, res) => {
  const result = await attendanceService.updateAttendancePunch({
    punchId: req.params.punchId,
    date: req.body.date,
    time: req.body.time
  });
  return sendSuccess(res, {
    message: "Attendance punch updated",
    ...result
  });
});

const deletePunch = asyncHandler(async (req, res) => {
  const result = await attendanceService.deleteAttendancePunch(
    req.params.punchId
  );
  return sendSuccess(res, {
    message: "Attendance punch deleted",
    ...result
  });
});

const deletePunchPair = asyncHandler(async (req, res) => {
  const result = await attendanceService.deleteAttendancePunchPair({
    punchInId: req.query.punchInId,
    punchOutId: req.query.punchOutId
  });
  return sendSuccess(res, {
    message: "Punch-in and punch-out pair deleted",
    ...result
  });
});

const deletePunches = asyncHandler(async (req, res) => {
  const result = await attendanceService.deleteAttendancePunches({
    employeeId: req.query.employeeId,
    date: req.query.date
  });
  return sendSuccess(res, {
    message: `${result.deletedCount} attendance punch(es) deleted`,
    ...result
  });
});

const importCsv = asyncHandler(async (req, res) => {
  const result = await attendanceService.importPunches({
    ...req.body,
    csv: req.file?.buffer.toString("utf8"),
    importedBy: req.user.id
  });
  return sendSuccess(res, {
    message: `Import complete: ${result.imported} punches added, ${result.duplicates} duplicates ignored, ${result.skipped} rows skipped`,
    ...result
  });
});

const importWorkbook = asyncHandler(async (req, res) => {
  const result = await attendanceService.importAttendanceWorkbook({
    buffer: req.file?.buffer,
    importedBy: req.user.id
  });
  return sendSuccess(res, {
    message: `Import complete: ${result.imported} punches added, ${result.duplicates} duplicates ignored, ${result.skipped} rows skipped`,
    ...result
  });
});

const createManual = asyncHandler(async (req, res) => {
  const result = await attendanceService.createManualPunches({
    ...req.body,
    recordedBy: req.user.id
  });
  return sendSuccess(res, {
    message: `Manual attendance saved: ${result.created} punch(es) added, ${result.duplicates} duplicates ignored`,
    ...result
  });
});

const downloadWorkbook = asyncHandler(async (req, res) => {
  const workbook = await attendanceService.createAttendanceWorkbook(
    req.query.date
  );
  res
    .status(200)
    .type(WORKBOOK_CONTENT_TYPE)
    .attachment(`attendance-template-${req.query.date}.xlsx`)
    .send(workbook);
});

const downloadPeriodicReportPdf = asyncHandler(async (req, res) => {
  const { fromDate, toDate, reports } =
    await attendanceService.getPeriodicAttendanceReportData({
      fromDate: req.query.fromDate,
      toDate: req.query.toDate,
      department: req.query.department || "",
      employeeId: req.query.employeeId || ""
    });
  const pdfBuffer = await generatePeriodicAttendanceReportPdf(reports);
  const rangeLabel =
    fromDate === toDate ? fromDate : `${fromDate}_to_${toDate}`;
  const safeCode =
    req.query.employeeId && reports[0]?.employee?.employeeCode
      ? `-${String(reports[0].employee.employeeCode).replace(/[^A-Za-z0-9_-]/g, "")}`
      : "";
  return res
    .status(200)
    .type("application/pdf")
    .attachment(`Periodic-Report${safeCode}-${rangeLabel}.pdf`)
    .send(pdfBuffer);
});

module.exports = {
  getMyAttendance,
  list,
  listPunches,
  updatePunch,
  deletePunch,
  deletePunchPair,
  deletePunches,
  importCsv,
  importWorkbook,
  createManual,
  downloadWorkbook,
  downloadPeriodicReportPdf
};
