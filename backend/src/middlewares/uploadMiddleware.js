const crypto = require("crypto");
const multer = require("multer");
const { AppError } = require("../utils/AppError");
const {
  ALLOWED_PHOTO_MIME_EXTENSIONS,
  EMPLOYEE_PHOTOS_DIR,
  EMPLOYEE_PHOTO_URL_PREFIX,
  MAX_PHOTO_BYTES,
  ensureUploadDirs
} = require("../utils/fileStorage");

ensureUploadDirs();

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, EMPLOYEE_PHOTOS_DIR);
  },
  filename(_req, file, cb) {
    const ext = ALLOWED_PHOTO_MIME_EXTENSIONS[file.mimetype] || ".jpg";
    cb(null, `${crypto.randomUUID()}${ext}`);
  }
});

function photoFileFilter(_req, file, cb) {
  if (!ALLOWED_PHOTO_MIME_EXTENSIONS[file.mimetype]) {
    return cb(new AppError("Photo must be a JPG, PNG, or WEBP image", 400));
  }
  return cb(null, true);
}

const uploadPhoto = multer({
  storage,
  fileFilter: photoFileFilter,
  limits: { fileSize: MAX_PHOTO_BYTES }
}).single("photo");

function handleEmployeePhotoUpload(req, res, next) {
  if (!req.is("multipart/form-data")) {
    return next();
  }

  return uploadPhoto(req, res, (err) => {
    if (err) return next(err);

    req.body = req.body || {};
    if (req.file) {
      const publicUrl = `${EMPLOYEE_PHOTO_URL_PREFIX}${req.file.filename}`;
      req.uploadedPhotoPath = publicUrl;
      req.body.photo = publicUrl;
    }

    return next();
  });
}

const MAX_WORKBOOK_BYTES = 10 * 1024 * 1024;

const uploadEmployeeWorkbook = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_WORKBOOK_BYTES }
}).single("employeeWorkbook");

function handleEmployeeWorkbookUpload(req, res, next) {
  return uploadEmployeeWorkbook(req, res, (err) => {
    if (err) return next(err);
    return next();
  });
}

module.exports = { handleEmployeePhotoUpload, handleEmployeeWorkbookUpload };
