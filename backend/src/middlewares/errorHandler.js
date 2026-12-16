const multer = require("multer");
const { env } = require("../config/env");
const { logger } = require("../config/logger");
const { deleteUploadedPhotoFile } = require("../utils/fileStorage");

function errorHandler(err, req, res, _next) {
  if (req?.uploadedPhotoPath) {
    deleteUploadedPhotoFile(req.uploadedPhotoPath).catch(() => {});
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Photo size must be under 2 MB"
        : err.message || "File upload error";
    return res.status(400).json({
      success: false,
      message
    });
  }

  if (err?.code === "ER_DUP_ENTRY") {
    return res.status(409).json({
      success: false,
      message: "Duplicate record already exists"
    });
  }

  if (err?.code === "ER_DATA_TOO_LONG" || err?.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid or oversized request payload"
    });
  }

  if (err?.code === "ER_NO_REFERENCED_ROW_2") {
    return res.status(400).json({
      success: false,
      message: "Referenced record was not found"
    });
  }

  if (err?.code === "ER_ROW_IS_REFERENCED_2") {
    return res.status(409).json({
      success: false,
      message: "Record is referenced by another resource and cannot be removed"
    });
  }

  const status = err?.status || 500;
  if (status >= 500 && !env.isTest) {
    logger.error({ err, requestId: req?.id }, "Unhandled API error");
  }

  const message =
    status >= 500 ? "Internal server error" : err?.message || "Request failed";

  return res.status(status).json({
    success: false,
    message
  });
}

module.exports = { errorHandler };
