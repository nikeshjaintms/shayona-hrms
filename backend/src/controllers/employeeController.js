const EmployeeModel = require("../models/EmployeeModel");
const employeeService = require("../services/employeeService");
const { AppError } = require("../utils/AppError");
const { asyncHandler } = require("../utils/asyncHandler");
const { parsePagination } = require("../utils/pagination");
const { sendSuccess } = require("../utils/response");

const WORKBOOK_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const PRIVILEGED_ROLES = new Set(["admin", "hr"]);
const SENSITIVE_PII_FIELDS = [
  "aadhaarNo",
  "panNo",
  "mobile",
  "email",
  "permanentAddress",
  "localAddress",
  "dateOfBirth",
  "fatherName",
  "pin"
];

function sanitizeEmployeeForRole(employee, user) {
  if (!employee) return employee;
  if (PRIVILEGED_ROLES.has(String(user?.role || "").toLowerCase())) {
    return employee;
  }
  const sanitized = { ...employee };
  for (const field of SENSITIVE_PII_FIELDS) {
    if (field in sanitized) {
      sanitized[field] = "";
    }
  }
  return sanitized;
}

const list = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await employeeService.listEmployeeDirectory({
    search: req.query.search || "",
    status: req.query.status || "",
    department: req.query.department || "",
    employeeId: req.query.employeeId || "",
    limit,
    offset,
    page
  });
  return sendSuccess(res, {
    ...result,
    employees: result.employees.map((emp) =>
      sanitizeEmployeeForRole(emp, req.user)
    )
  });
});

const masterOptions = asyncHandler(async (_req, res) => {
  const options = await employeeService.getMasterOptions();
  return sendSuccess(res, { options });
});

const getById = asyncHandler(async (req, res) => {
  const employee = await EmployeeModel.findById(req.params.id);
  if (!employee) {
    throw new AppError("Employee not found", 404);
  }
  return sendSuccess(res, {
    employee: sanitizeEmployeeForRole(employee, req.user)
  });
});

const create = asyncHandler(async (req, res) => {
  const employee = await employeeService.createEmployee(req.validatedEmployee);
  return sendSuccess(
    res,
    { message: "Employee saved successfully", employee },
    201
  );
});

const update = asyncHandler(async (req, res) => {
  const employee = await employeeService.updateEmployee(
    req.params.id,
    req.validatedEmployee
  );
  return sendSuccess(res, {
    message: "Employee updated successfully",
    employee
  });
});

const remove = asyncHandler(async (req, res) => {
  const employee = await employeeService.deleteEmployee(req.params.id);
  return sendSuccess(res, {
    message: "Employee deleted successfully",
    employee
  });
});

const bulkDelete = asyncHandler(async (req, res) => {
  const deletedCount = await employeeService.deleteEmployees(req.body.ids);
  return sendSuccess(res, {
    message: `${deletedCount} employee record(s) deleted`,
    deletedCount
  });
});

const importCsv = asyncHandler(async (req, res) => {
  const records = req.body?.employees;
  if (!Array.isArray(records) || records.length === 0) {
    throw new AppError("No employee records provided for import", 400);
  }

  const { created, updated, skipped, errors, errorRows } =
    await employeeService.importEmployeesCsv(records);
  return sendSuccess(res, {
    message: `Import complete: ${created} created, ${skipped} skipped (duplicate)`,
    created,
    updated,
    skipped,
    errors,
    errorRows
  });
});

const downloadTemplateWorkbook = asyncHandler(async (_req, res) => {
  const workbook = await employeeService.createEmployeeWorkbookTemplate();
  return res
    .status(200)
    .type(WORKBOOK_CONTENT_TYPE)
    .attachment("shayona-emp-upload-template.xlsx")
    .send(workbook);
});

const importWorkbook = asyncHandler(async (req, res) => {
  const { created, updated, skipped, errors, errorRows } =
    await employeeService.importEmployeeWorkbook(req.file?.buffer);
  return sendSuccess(res, {
    message: `Import complete: ${created} created, ${skipped} skipped (duplicate)`,
    created,
    updated,
    skipped,
    errors,
    errorRows
  });
});

const downloadImportErrorsWorkbook = asyncHandler(async (req, res) => {
  const errorRows = req.body?.errorRows;
  if (!Array.isArray(errorRows) || errorRows.length === 0) {
    throw new AppError("No import error rows provided", 400);
  }
  const workbook = await employeeService.createEmployeeErrorWorkbook(errorRows);
  const dateTag = new Date().toISOString().slice(0, 10);
  return res
    .status(200)
    .type(WORKBOOK_CONTENT_TYPE)
    .attachment(`employee-import-errors-${dateTag}.xlsx`)
    .send(workbook);
});

module.exports = {
  list,
  masterOptions,
  getById,
  create,
  update,
  remove,
  bulkDelete,
  importCsv,
  downloadTemplateWorkbook,
  importWorkbook,
  downloadImportErrorsWorkbook
};
