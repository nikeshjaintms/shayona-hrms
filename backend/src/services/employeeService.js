const { withTransaction } = require("../config/db");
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
    deptCounts,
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
    EmployeeModel.countGroupedBy("department_name"),
    computeNextEmployeeIdentifiers()
  ]);

  return {
    employees,
    pagination: buildPaginationMeta(filteredTotal, { limit, page }),
    stats: {
      total: totalCount,
      active: activeCount,
      otEnabled: otCount,
      departments: Object.keys(deptCounts).filter(Boolean).length,
      ...nextIds
    }
  };
}

async function getMasterOptions() {
  const [departments, designations] = await Promise.all([
    DepartmentModel.findAll({
      where: { status: "Active" },
      orderBy: "department_code ASC"
    }),
    DesignationModel.findAll({
      where: { status: "Active" },
      orderBy: "designation_code ASC"
    })
  ]);

  return {
    ...masterData,
    departments:
      departments.length > 0
        ? departments.map((department) => ({
            id: String(department.id),
            label: `${department.departmentCode} - ${department.departmentName}`
          }))
        : masterData.departments,
    designations:
      designations.length > 0
        ? designations.map((designation) => ({
            id: String(designation.id),
            label: `${designation.designationCode} - ${designation.designationName}`
          }))
        : masterData.designations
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

module.exports = {
  listEmployeeDirectory,
  getMasterOptions,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  deleteEmployees,
  importEmployeesCsv
};
