const path = require("path");
const multer = require("multer");
const { AppError } = require("../utils/AppError");

const MAX_LOCKER_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "text/plain": [".txt"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
    ".docx"
  ]
};

function hasValidMagicBytes(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return false;

  switch (mimeType) {
    case "application/pdf":
      return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    case "image/jpeg":
      return (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
      );
    case "image/png":
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case "image/webp":
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return (
        buffer.length >= 4 &&
        buffer[0] === 0x50 &&
        buffer[1] === 0x4b &&
        buffer[2] === 0x03 &&
        buffer[3] === 0x04
      );
    case "text/plain": {
      const sample = buffer.subarray(0, Math.min(buffer.length, 8192));
      return !sample.includes(0x00);
    }
    default:
      return false;
  }
}

function lockerFileFilter(_req, file, cb) {
  const allowedExts = ALLOWED_MIME_TYPES[file.mimetype];
  if (!allowedExts) {
    return cb(
      new AppError(
        "Unsupported file type. Allowed: PDF, JPG, PNG, WEBP, TXT, DOCX",
        400
      )
    );
  }

  const ext = path.extname(file.originalname || "").toLowerCase();
  if (!allowedExts.includes(ext)) {
    return cb(new AppError("File extension does not match file type", 400));
  }

  return cb(null, true);
}

const uploadLockerFile = multer({
  storage: multer.memoryStorage(),
  fileFilter: lockerFileFilter,
  limits: { fileSize: MAX_LOCKER_FILE_BYTES, files: 1 }
}).single("document");

function handleLockerUpload(req, res, next) {
  return uploadLockerFile(req, res, (err) => {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return next(new AppError("Document must be 10 MB or smaller", 400));
    }
    if (err) return next(err);

    if (req.file && !hasValidMagicBytes(req.file.buffer, req.file.mimetype)) {
      return next(
        new AppError("File content does not match the declared file type", 400)
      );
    }

    return next();
  });
}

module.exports = {
  MAX_LOCKER_FILE_BYTES,
  ALLOWED_MIME_TYPES,
  hasValidMagicBytes,
  handleLockerUpload
};
