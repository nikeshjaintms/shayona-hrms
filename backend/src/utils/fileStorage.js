const fs = require("fs");
const path = require("path");

const UPLOADS_ROOT = path.resolve(__dirname, "../../uploads");
const EMPLOYEE_PHOTOS_DIR = path.join(UPLOADS_ROOT, "employees");
const EMPLOYEE_PHOTO_URL_PREFIX = "/uploads/employees/";
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

const ALLOWED_PHOTO_MIME_EXTENSIONS = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp"
};

function ensureUploadDirs() {
  fs.mkdirSync(EMPLOYEE_PHOTOS_DIR, { recursive: true });
}

async function deleteUploadedPhotoFile(photoUrl) {
  if (
    typeof photoUrl !== "string" ||
    !photoUrl.startsWith(EMPLOYEE_PHOTO_URL_PREFIX)
  ) {
    return;
  }

  const fileName = path.basename(
    photoUrl.slice(EMPLOYEE_PHOTO_URL_PREFIX.length)
  );
  if (!fileName || fileName === "." || fileName === "..") return;

  const targetPath = path.resolve(EMPLOYEE_PHOTOS_DIR, fileName);
  if (!targetPath.startsWith(EMPLOYEE_PHOTOS_DIR + path.sep)) return;

  try {
    await fs.promises.unlink(targetPath);
  } catch (err) {
    if (err?.code !== "ENOENT") {
      throw err;
    }
  }
}

module.exports = {
  UPLOADS_ROOT,
  EMPLOYEE_PHOTOS_DIR,
  EMPLOYEE_PHOTO_URL_PREFIX,
  MAX_PHOTO_BYTES,
  ALLOWED_PHOTO_MIME_EXTENSIONS,
  ensureUploadDirs,
  deleteUploadedPhotoFile
};
