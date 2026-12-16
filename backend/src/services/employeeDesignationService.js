const { withTransaction } = require("../config/db");
const DesignationModel = require("../models/DesignationModel");
const EmployeeModel = require("../models/EmployeeModel");
const { AppError } = require("../utils/AppError");
const { buildPaginationMeta } = require("../utils/pagination");
const {
  isDesignationCategory
} = require("../utils/validators/employeeValidator");

const DESIGNATION_EMPLOYEE_SEARCH_COLUMNS = [
  "employee_code",
  "name",
  "department_name",
  "mobile"
];

const Designation_CATEGORY = {
  id: "03 - Designation",
  name: "Designation"
};

const DEFAULT_NON_Designation_CATEGORY = {
  id: "02 - PERMANENT",
  name: "PERMANENT"
};

async function requireExistingDesignation(id) {
  const Designation = await DesignationModel.findById(id);
  if (!Designation) {
    throw new AppError("Designation not found", 404);
  }
  return Designation;
}

async function getAssignedCountsByDesignation() {
  return EmployeeModel.countGroupedBy("designation_id", {
    designation_id: { notNull: true }
  });
}

async function getAssignedEmployeeCount(DesignationId) {
  return EmployeeModel.count({
    designation_id: String(DesignationId)
  });
}

async function syncDesignationNameForEmployees(
  DesignationId,
  DesignationName,
  conn
) {
  return EmployeeModel.updateMany(
    { designation_id: String(DesignationId) },
    { designationName: DesignationName },
    conn
  );
}

async function resolveDesignationAssignmentForEmployee(data) {
  const designationId = Number(data.designationId);
  if (
    !isDesignationCategory(data.categoryId) &&
    (!Number.isInteger(designationId) || designationId <= 0)
  ) {
    return null;
  }

  const Designation = await DesignationModel.findById(designationId);
  if (!Designation) {
    return "Selected Designation was not found in Designation Master";
  }

  data.designationId = Number(Designation.id);
  data.designationName = Designation.designationName;
  return null;
}

async function getDesignationEmployees(
  DesignationId,
  { search = "", limit = null, offset = 0, page = 1 } = {}
) {
  const Designation = await requireExistingDesignation(DesignationId);
  const where = { designation_id: String(Designation.id) };
  const searchSpec = {
    term: search,
    columns: DESIGNATION_EMPLOYEE_SEARCH_COLUMNS
  };

  const [employees, filteredTotal, totalAssigned] = await Promise.all([
    EmployeeModel.findAll({
      where,
      search: searchSpec,
      excludeFields: ["photo"],
      orderBy: "employee_code ASC",
      limit,
      offset
    }),
    EmployeeModel.count(where, null, searchSpec),
    EmployeeModel.count(where)
  ]);

  return {
    Designation: {
      ...Designation,
      DesignationCode: Designation.designationCode,
      DesignationName: Designation.designationName,
      status: Designation.status === "Inactive" ? "Inactive" : "Active",
      employeeCount: totalAssigned
    },
    employees,
    pagination: buildPaginationMeta(filteredTotal, { limit, page })
  };
}

async function assignEmployeesToDesignation(DesignationId, employeeIds = []) {
  const Designation = await requireExistingDesignation(DesignationId);

  await withTransaction(async (conn) => {
    const found = await EmployeeModel.findByIds(employeeIds, conn);
    if (found.length !== employeeIds.length) {
      throw new AppError("One or more selected employees were not found", 404);
    }

    await EmployeeModel.updateMany(
      { id: employeeIds },
      {
        categoryId: Designation_CATEGORY.id,
        categoryName: Designation_CATEGORY.name,
        designationId: Number(Designation.id),
        designationName: Designation.designationName
      },
      conn
    );
  });

  return getDesignationEmployees(Designation.id);
}

async function unassignEmployeeFromDesignation(DesignationId, employeeId) {
  const Designation = await requireExistingDesignation(DesignationId);
  const linkedEmployee = await EmployeeModel.findOne({
    id: Number(employeeId),
    designation_id: String(Designation.id)
  });

  if (!linkedEmployee) {
    throw new AppError("Assigned employee not found for this Designation", 404);
  }

  await EmployeeModel.update(linkedEmployee.id, {
    designationId: null,
    designationName: "",
    categoryId: DEFAULT_NON_Designation_CATEGORY.id,
    categoryName: DEFAULT_NON_Designation_CATEGORY.name
  });

  return getDesignationEmployees(Designation.id);
}

module.exports = {
  getAssignedCountsByDesignation,
  getAssignedEmployeeCount,
  syncDesignationNameForEmployees,
  resolveDesignationAssignmentForEmployee,
  getDesignationEmployees,
  assignEmployeesToDesignation,
  unassignEmployeeFromDesignation
};
