const multer = require("multer");
const { MAX_CSV_BYTES } = require("../utils/attendanceCsv");

const MAX_WORKBOOK_BYTES = 10 * 1024 * 1024;

const uploadAttendanceCsv = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CSV_BYTES }
}).single("attendanceCsv");

const uploadAttendanceWorkbook = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_WORKBOOK_BYTES }
}).single("attendanceWorkbook");

function handleAttendanceCsvUpload(req, res, next) {
  uploadAttendanceCsv(req, res, next);
}

function handleAttendanceWorkbookUpload(req, res, next) {
  uploadAttendanceWorkbook(req, res, next);
}

module.exports = {
  handleAttendanceCsvUpload,
  handleAttendanceWorkbookUpload
};
