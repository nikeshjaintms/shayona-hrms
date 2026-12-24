const { withTransaction } = require("../config/db");
const ExcelJS = require("exceljs");
const masterData = require("../config/employeeMasterData.json");
const EmployeeModel = require("../models/EmployeeModel");
const { AppError } = require("../utils/AppError");
const { buildPaginationMeta } = require("../utils/pagination");
const { deleteUploadedPhotoFile } = require("../utils/fileStorage");
const {
  normalizeEmployeePayload,
  validateEmployeeData
} = require("../utils/validators/employeeValidator");
const employeeContractorService = require("./employeeContractorService");
const employeeDesignationService = require("./employeeDesignationService");
const employeeDepartmentService = require("./employeeDepartmentService");
const DesignationModel = require("../models/DesignationModel");
const DepartmentModel = require("../models/DepartmentModel");
const ContractorModel = require("../models/ContractorModel");

const EMPLOYEE_SEARCH_COLUMNS = [
  "employee_code",
  "name",
  "email",
  "mobile",
  "department_name",
  "designation_name",
  "swipe_card_no",
  "user_id"
];

const VALID_STATUS_FILTERS = ["Active", "Inactive", "Resigned"];

async function computeNextEmployeeIdentifiers() {
  const rows = await EmployeeModel.findAll({
    excludeFields: ["photo"],
    orderBy: "employee_code DESC"
  });
  const maxCode = rows.reduce((max, emp) => {
    const num = Number.parseInt(emp.employeeCode, 10);
    return Number.isFinite(num) && num > max ? num : max;
  }, 0);
  const nextNum = maxCode + 1;
  const nextCode = String(nextNum).padStart(4, "0");
  return {
    nextEmployeeCode: nextCode,
    nextUserId: nextCode
  };
}

async function listEmployeeDirectory({
  search = "",
  status = "",
  department = "",
  employeeId = "",
  limit = null,
  offset = 0,
  page = 1
} = {}) {
  const where = {};
  if (VALID_STATUS_FILTERS.includes(status)) {
    where.status = status;
  }
  if (department && department !== "ALL") {
    where.department_name = department;
  }
  if (employeeId && employeeId !== "ALL") {
    const numEmpId = Number(employeeId);
    if (Number.isInteger(numEmpId) && numEmpId > 0) {
      where.id = numEmpId;
    }
  }
  const searchSpec = {
    term: search,
    columns: EMPLOYEE_SEARCH_COLUMNS
  };

  const [
    employees,
    filteredTotal,
    totalCount,
    activeCount,
    otCount,
    activeDepartmentCount,
    nextIds
  ] = await Promise.all([
    EmployeeModel.findAll({
      where,
      search: searchSpec,
      excludeFields: ["photo"],
      orderBy: "employee_code ASC",
      limit,
      offset
    }),
    EmployeeModel.count(where, null, searchSpec),
    EmployeeModel.count(),
    EmployeeModel.count({ status: "Active" }),
    EmployeeModel.count({ ot_allowed: "Y" }),
    DepartmentModel.count({ status: "Active" }),
    computeNextEmployeeIdentifiers()
  ]);

  return {
    employees,
    pagination: buildPaginationMeta(filteredTotal, { limit, page }),
    stats: {
      total: totalCount,
      active: activeCount,
      otEnabled: otCount,
      departments: activeDepartmentCount,
      ...nextIds
    }
  };
}

async function getMasterOptions() {
  const [departments, designations, contractors] = await Promise.all([
    DepartmentModel.findAll({
      where: { status: "Active" },
      orderBy: "department_code ASC"
    }),
    DesignationModel.findAll({
      where: { status: "Active" },
      orderBy: "designation_code ASC"
    }),
    ContractorModel.findAll({
      where: { status: "Active" },
      orderBy: "contractor_code ASC"
    })
  ]);

  return {
    ...masterData,
    departments: departments.map((department) => ({
      id: String(department.id),
      label: `${department.departmentCode} - ${department.departmentName}`
    })),
    designations: designations.map((designation) => ({
      id: String(designation.id),
      label: `${designation.designationCode} - ${designation.designationName}`
    })),
    contractors: contractors.map((contractor) => ({
      id: String(contractor.id),
      contractorCode: contractor.contractorCode,
      contractorName: contractor.contractorName,
      label: `${contractor.contractorCode} - ${contractor.contractorName}`
    }))
  };
}

async function createEmployee(data) {
  const contractorError =
    await employeeContractorService.resolveContractorAssignmentForEmployee(
      data
    );
  if (contractorError) {
    throw new AppError(contractorError, 400);
  }

  const departmentError =
    await employeeDepartmentService.resolveDepartmentAssignmentForEmployee(
      data
    );
  if (departmentError) {
    throw new AppError(departmentError, 400);
  }

  const designationError =
    await employeeDesignationService.resolveDesignationAssignmentForEmployee(
      data
    );
  if (designationError) {
    throw new AppError(designationError, 400);
  }

  const dup = await EmployeeModel.findOne({
    employee_code: { lowerEq: data.employeeCode }
  });
  if (dup) {
    throw new AppError(
      `Employee Code "${data.employeeCode}" already exists`,
      409
    );
  }

  return EmployeeModel.create({
    ...data,
    photo: data.photo || ""
  });
}

async function updateEmployee(id, data) {
  const existing = await EmployeeModel.findById(id);
  if (!existing) {
    throw new AppError("Employee not found", 404);
  }

  const contractorError =
    await employeeContractorService.resolveContractorAssignmentForEmployee(
      data
    );
  if (contractorError) {
    throw new AppError(contractorError, 400);
  }

  const departmentError =
    await employeeDepartmentService.resolveDepartmentAssignmentForEmployee(
      data
    );
  if (departmentError) {
    throw new AppError(departmentError, 400);
  }

  const designationError =
    await employeeDesignationService.resolveDesignationAssignmentForEmployee(
      data
    );
  if (designationError) {
    throw new AppError(designationError, 400);
  }

  const dup = await EmployeeModel.findOne({
    employee_code: { lowerEq: data.employeeCode },
    id: { ne: Number(id) }
  });
  if (dup) {
    throw new AppError(
      `Employee Code "${data.employeeCode}" already exists`,
      409
    );
  }

  const updatePayload = { ...data };
  if (updatePayload.photo === undefined) {
    updatePayload.photo = existing.photo || "";
  }

  const updated = await EmployeeModel.update(id, updatePayload);
  if (existing.photo && existing.photo !== updated.photo) {
    await deleteUploadedPhotoFile(existing.photo);
  }
  return updated;
}

async function deleteEmployee(id) {
  const employee = await EmployeeModel.remove(id);
  if (!employee) {
    throw new AppError("Employee not found", 404);
  }
  if (employee.photo) {
    await deleteUploadedPhotoFile(employee.photo);
  }
  return employee;
}

async function deleteEmployees(ids = []) {
  const existing = await EmployeeModel.findByIds(ids);
  const deletedCount = await EmployeeModel.removeMany(ids);
  for (const emp of existing) {
    if (emp.photo) {
      await deleteUploadedPhotoFile(emp.photo);
    }
  }
  return deletedCount;
}

function expandScientificDigits(value) {
  const str = String(value ?? "").trim();
  const match = str.match(/^(\d+)(?:\.(\d+))?[eE]\+?(\d+)$/);
  if (!match) return str;
  const digits = match[1] + (match[2] || "");
  const shift = Number(match[3]) - (match[2] || "").length;
  if (shift < 0) return str;
  return digits + "0".repeat(shift);
}

function normalizeCsvDate(value) {
  const str = String(value ?? "").trim();
  if (!str) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  const match = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2}|\d{4})$/);
  if (!match) return str;

  const day = match[1].padStart(2, "0");
  const month = match[2].padStart(2, "0");
  let year = match[3];
  if (year.length === 2) {
    const yy = Number(year);
    const pivot = (new Date().getFullYear() % 100) + 5;
    year = String(yy <= pivot ? 2000 + yy : 1900 + yy);
  }
  return `${year}-${month}-${day}`;
}

function normalizeCsvEmployeeRecord(rawRecord = {}) {
  const patched = { ...rawRecord };
  const rawCode = String(patched.employeeCode ?? patched.userId ?? "").trim();
  if (/^\d{1,3}$/.test(rawCode)) {
    patched.employeeCode = rawCode.padStart(4, "0");
  } else if (rawCode) {
    patched.employeeCode = rawCode;
  }

  if (patched.aadhaarNo !== undefined) {
    patched.aadhaarNo = expandScientificDigits(patched.aadhaarNo);
  }
  if (patched.mobile !== undefined) {
    patched.mobile = expandScientificDigits(patched.mobile);
  }
  if (patched.pin !== undefined) {
    patched.pin = expandScientificDigits(patched.pin);
  }
  if (patched.dateOfBirth !== undefined) {
    patched.dateOfBirth = normalizeCsvDate(patched.dateOfBirth);
  }
  if (patched.joiningDate !== undefined) {
    patched.joiningDate = normalizeCsvDate(patched.joiningDate);
  }
  if (patched.resignDate !== undefined) {
    patched.resignDate = normalizeCsvDate(patched.resignDate);
  }

  const data = normalizeEmployeePayload(patched);
  if (data.dateOfBirth) data.dateOfBirthEnabled = true;
  if (data.joiningDate) data.joiningDateEnabled = true;
  if (data.resignDate) data.resignDateEnabled = true;

  return data;
}

async function importEmployeesCsv(records) {
  const existingEmployees = await EmployeeModel.findAll({
    excludeFields: ["photo"]
  });
  const existingCodes = new Set(
    existingEmployees.map((emp) =>
      String(emp.employeeCode || "")
        .trim()
        .toLowerCase()
    )
  );
  const seenCodesInBatch = new Set();

  const validRecords = [];
  const errors = [];
  const errorRows = [];
  let skipped = 0;

  for (let i = 0; i < records.length; i += 1) {
    const rawRow = records[i] || {};
    const data = normalizeCsvEmployeeRecord(rawRow);
    const codeKey = data.employeeCode.toLowerCase();

    if (
      /^[A-Za-z0-9-]{2,15}$/.test(data.employeeCode) &&
      (existingCodes.has(codeKey) || seenCodesInBatch.has(codeKey))
    ) {
      skipped += 1;
      continue;
    }

    const errMsg = validateEmployeeData(data);
    if (errMsg) {
      errors.push(`Row ${i + 1}: ${errMsg}`);
      errorRows.push({
        rowNumber: i + 1,
        employeeCode: data.employeeCode || String(rawRow.employeeCode || ""),
        name: data.name || String(rawRow.name || ""),
        error: errMsg,
        rawRow
      });
      continue;
    }

    const contractorErr =
      await employeeContractorService.resolveContractorAssignmentForEmployee(
        data
      );
    if (contractorErr) {
      errors.push(`Row ${i + 1}: ${contractorErr}`);
      errorRows.push({
        rowNumber: i + 1,
        employeeCode: data.employeeCode,
        name: data.name,
        error: contractorErr,
        rawRow
      });
      continue;
    }

    const departmentErr =
      await employeeDepartmentService.resolveDepartmentAssignmentForEmployee(
        data
      );
    if (departmentErr) {
      errors.push(`Row ${i + 1}: ${departmentErr}`);
      errorRows.push({
        rowNumber: i + 1,
        employeeCode: data.employeeCode,
        name: data.name,
        error: departmentErr,
        rawRow
      });
      continue;
    }

    const designationErr =
      await employeeDesignationService.resolveDesignationAssignmentForEmployee(
        data
      );
    if (designationErr) {
      errors.push(`Row ${i + 1}: ${designationErr}`);
      errorRows.push({
        rowNumber: i + 1,
        employeeCode: data.employeeCode,
        name: data.name,
        error: designationErr,
        rawRow
      });
      continue;
    }

    seenCodesInBatch.add(codeKey);
    validRecords.push(data);
  }

  let created = 0;
  if (validRecords.length > 0) {
    await withTransaction(async (conn) => {
      for (const data of validRecords) {
        await EmployeeModel.create({ ...data, photo: "" }, conn);
        created += 1;
      }
    });
  }

  return {
    created,
    updated: 0,
    skipped,
    errors,
    errorRows
  };
}

const EMPLOYEE_WORKBOOK_COLUMNS = [
  { key: "employeeCode", width: 16, text: true },
  { key: "name", width: 28 },
  { key: "fatherName", width: 24 },
  { key: "dateOfBirth", width: 14, text: true, date: true },
  { key: "sex", width: 8 },
  { key: "email", width: 28 },
  { key: "qualification", width: 16 },
  { key: "permanentAddress", width: 32 },
  { key: "localAddress", width: 32 },
  { key: "state", width: 16 },
  { key: "city", width: 16 },
  { key: "pin", width: 12, text: true },
  { key: "mobile", width: 16, text: true },
  { key: "experienceHistory", width: 24 },
  { key: "aadhaarNo", width: 18, text: true },
  { key: "panNo", width: 16, text: true },
  { key: "companyId", width: 30 },
  { key: "departmentId", width: 22 },
  { key: "designationId", width: 22 },
  { key: "categoryId", width: 20 },
  { key: "contractorId", width: 14, text: true },
  { key: "contractorName", width: 26 },
  { key: "otAllowed", width: 12 },
  { key: "swipeCardNo", width: 18, text: true },
  { key: "joiningDate", width: 14, text: true, date: true },
  { key: "resignDate", width: 14, text: true, date: true },
  { key: "entryRequired", width: 14, text: true },
  { key: "status", width: 12 },
  { key: "shiftType", width: 12 },
  { key: "shift1", width: 24 },
  { key: "weeklyOff1", width: 12 },
  { key: "weeklyOff2", width: 12 },
  { key: "showOvertime", width: 14 }
];

const WORKBOOK_COLUMN_BY_LOWER = new Map(
  EMPLOYEE_WORKBOOK_COLUMNS.map((col) => [col.key.toLowerCase(), col])
);
const MAX_EMPLOYEE_WORKBOOK_ROWS = 5000;

function extractWorkbookCellValue(value) {
  if (value === undefined || value === null) return "";
  if (typeof value === "object") {
    if ("result" in value) return extractWorkbookCellValue(value.result);
    if (Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text || "").join("");
    }
    if ("text" in value && typeof value.text === "string") {
      return value.text;
    }
  }
  return value;
}

function formatWorkbookCell(rawValue, colSpec) {
  const value = extractWorkbookCellValue(rawValue);
  if (value === undefined || value === null || value === "") return "";

  if (colSpec?.date) {
    if (value instanceof Date) {
      return value.toISOString().slice(0, 10);
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      const serialDay = Math.floor(value);
      return new Date(Date.UTC(1899, 11, 30) + serialDay * 86400000)
        .toISOString()
        .slice(0, 10);
    }
  }

  if (typeof value === "number") {
    return String(value);
  }
  return String(value).trim();
}

function styleWorkbookHeader(worksheet) {
  const header = worksheet.getRow(1);
  header.height = 24;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF155E75" }
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  worksheet.views = [{ state: "frozen", ySplit: 1 }];
}

async function createEmployeeWorkbookTemplate() {
  const sampleRows = await EmployeeModel.findAll({
    excludeFields: ["photo"],
    orderBy: "employee_code ASC",
    limit: 1,
    offset: 0
  });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Shayona HRMS";

  const worksheet = workbook.addWorksheet("Employees");
  worksheet.columns = EMPLOYEE_WORKBOOK_COLUMNS.map((col) => ({
    header: col.key,
    key: col.key,
    width: col.width
  }));
  styleWorkbookHeader(worksheet);

  EMPLOYEE_WORKBOOK_COLUMNS.forEach((col, index) => {
    if (col.text) {
      worksheet.getColumn(index + 1).numFmt = "@";
    }
  });

  if (sampleRows[0]) {
    const sample = sampleRows[0];
    const rowValues = {};
    for (const col of EMPLOYEE_WORKBOOK_COLUMNS) {
      const val = sample[col.key];
      rowValues[col.key] = val === undefined || val === null ? "" : String(val);
    }
    worksheet.addRow(rowValues);
  }

  return workbook.xlsx.writeBuffer();
}

async function createEmployeeErrorWorkbook(errorRows = []) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Shayona HRMS";

  const worksheet = workbook.addWorksheet("Import Errors");
  const columns = [
    { header: "importRow", key: "importRow", width: 12 },
    { header: "importError", key: "importError", width: 38 },
    ...EMPLOYEE_WORKBOOK_COLUMNS.map((col) => ({
      header: col.key,
      key: col.key,
      width: col.width
    }))
  ];
  worksheet.columns = columns;
  styleWorkbookHeader(worksheet);

  for (const item of errorRows) {
    const raw = item.rawRow || {};
    const rowValues = {
      importRow: item.rowNumber ?? "",
      importError: item.error ?? ""
    };
    for (const col of EMPLOYEE_WORKBOOK_COLUMNS) {
      const val = raw[col.key] ?? item[col.key] ?? "";
      rowValues[col.key] = val === undefined || val === null ? "" : String(val);
    }
    worksheet.addRow(rowValues);
  }

  return workbook.xlsx.writeBuffer();
}

async function importEmployeeWorkbook(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
    throw new AppError("Choose a non-empty Excel employee workbook", 400);
  }
  if (buffer.subarray(0, 2).toString("ascii") !== "PK") {
    throw new AppError("Choose a valid .xlsx employee workbook", 400);
  }

  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new AppError(
      "Unable to open the Excel workbook. Download a fresh template and try again.",
      400
    );
  }

  const worksheet =
    workbook.getWorksheet("Employees") || workbook.worksheets[0];
  if (!worksheet || worksheet.rowCount < 2) {
    throw new AppError(
      "Excel file must include a header row and at least one employee row",
      400
    );
  }
  if (worksheet.rowCount - 1 > MAX_EMPLOYEE_WORKBOOK_ROWS) {
    throw new AppError(
      `Workbook cannot contain more than ${MAX_EMPLOYEE_WORKBOOK_ROWS} employee rows`,
      400
    );
  }

  const headerRow = worksheet.getRow(1);
  const columnMappings = [];
  let hasCodeCol = false;
  let hasNameCol = false;

  for (let colIdx = 1; colIdx <= headerRow.cellCount; colIdx += 1) {
    const rawHeader = String(
      extractWorkbookCellValue(headerRow.getCell(colIdx).value) || ""
    ).trim();
    if (!rawHeader) continue;
    const lower = rawHeader.toLowerCase();
    if (lower === "importrow" || lower === "importerror") continue;
    const colSpec = WORKBOOK_COLUMN_BY_LOWER.get(lower);
    const canonicalKey = colSpec ? colSpec.key : rawHeader;
    if (canonicalKey === "employeeCode") hasCodeCol = true;
    if (canonicalKey === "name") hasNameCol = true;
    columnMappings.push({ colIdx, key: canonicalKey, colSpec });
  }

  if (!hasCodeCol || !hasNameCol) {
    throw new AppError(
      "Workbook columns do not match the employee template. Download a fresh Excel template and try again.",
      400
    );
  }

  const records = [];
  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const record = {};
    let hasAnyValue = false;

    for (const mapping of columnMappings) {
      const formatted = formatWorkbookCell(
        row.getCell(mapping.colIdx).value,
        mapping.colSpec
      );
      if (formatted !== "") hasAnyValue = true;
      record[mapping.key] = formatted;
    }

    if (!hasAnyValue) continue;
    if (typeof record.showOvertime === "string" && record.showOvertime !== "") {
      record.showOvertime = record.showOvertime.toLowerCase() !== "false";
    }
    records.push(record);
  }

  if (records.length === 0) {
    throw new AppError(
      "Excel file must contain at least one non-empty employee row",
      400
    );
  }

  return importEmployeesCsv(records);
}

module.exports = {
  listEmployeeDirectory,
  getMasterOptions,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  deleteEmployees,
  importEmployeesCsv,
  createEmployeeWorkbookTemplate,
  createEmployeeErrorWorkbook,
  importEmployeeWorkbook
};
