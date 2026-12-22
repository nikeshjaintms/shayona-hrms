const lockerService = require("../services/lockerService");
const { AppError } = require("../utils/AppError");
const { asyncHandler } = require("../utils/asyncHandler");
const { parsePagination } = require("../utils/pagination");
const { sendSuccess } = require("../utils/response");
const {
  uploadDocumentSchema,
  updateDocumentSchema,
  unlockDocumentSchema,
  changePasswordSchema,
  parseOrError
} = require("../utils/validators/lockerValidator");

const list = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await lockerService.listDocuments({
    user: req.user,
    employeeId: req.query.employeeId,
    search: req.query.search,
    limit,
    offset,
    page
  });
  return sendSuccess(res, result);
});

const upload = asyncHandler(async (req, res) => {
  const { data, error } = parseOrError(uploadDocumentSchema, req.body || {});
  if (error) throw new AppError(error, 400);

  const document = await lockerService.uploadDocument({
    file: req.file,
    payload: data,
    req
  });

  return sendSuccess(res, { document }, 201);
});

const updateMetadata = asyncHandler(async (req, res) => {
  const { data, error } = parseOrError(updateDocumentSchema, req.body || {});
  if (error) throw new AppError(error, 400);

  const document = await lockerService.updateDocumentMetadata({
    id: req.params.id,
    payload: data,
    req
  });

  return sendSuccess(res, { document });
});

const unlock = asyncHandler(async (req, res) => {
  const { data, error } = parseOrError(unlockDocumentSchema, req.body || {});
  if (error) throw new AppError(error, 400);

  const disposition =
    req.body?.disposition === "inline" ? "inline" : "attachment";

  const { buffer, mimeType, filename } = await lockerService.unlockDocument({
    id: req.params.id,
    password: data.password,
    req
  });

  res.setHeader("Content-Type", mimeType);
  res.setHeader(
    "Content-Disposition",
    `${disposition}; filename="${filename}"`
  );
  res.setHeader(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, private"
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Document-Filename", filename);

  return res.status(200).send(buffer);
});

const changePassword = asyncHandler(async (req, res) => {
  const { data, error } = parseOrError(changePasswordSchema, req.body || {});
  if (error) throw new AppError(error, 400);

  const document = await lockerService.changeDocumentPassword({
    id: req.params.id,
    currentPassword: data.currentPassword,
    newPassword: data.newPassword,
    req
  });

  return sendSuccess(res, {
    document,
    message: "Document password updated successfully"
  });
});

const remove = asyncHandler(async (req, res) => {
  const { data, error } = parseOrError(unlockDocumentSchema, req.body || {});
  if (error) throw new AppError(error, 400);

  const result = await lockerService.deleteDocument({
    id: req.params.id,
    password: data.password,
    req
  });
  return sendSuccess(res, { ...result, message: "Document deleted" });
});

const logs = asyncHandler(async (req, res) => {
  const entries = await lockerService.getDocumentLogs({
    id: req.params.id,
    req
  });
  return sendSuccess(res, { logs: entries });
});

const verifyAudit = asyncHandler(async (_req, res) => {
  const verification = await lockerService.verifyFullAuditChain();
  return sendSuccess(res, { verification });
});

module.exports = {
  list,
  upload,
  updateMetadata,
  unlock,
  changePassword,
  remove,
  logs,
  verifyAudit
};
