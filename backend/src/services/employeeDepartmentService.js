const { withTransaction } = require("../config/db");
const DepartmentModel = require("../models/DepartmentModel");
const EmployeeModel = require("../models/EmployeeModel");
const { AppError } = require("../utils/AppError");
const { buildPaginationMeta } = require("../utils/pagination");
const {
  isDepartmentCategory
} = require("../utils/validators/employeeValidator");

const DEPARTMENT_EMPLOYEE_SEARCH_COLUMNS = [
  "employee_code",
  "name",
  "designation_name",
  "mobile"
];

const Department_CATEGORY = {
  id: "03 - Department",
  name: "Department"
};

const DEFAULT_NON_Department_CATEGORY = {
  id: "02 - PERMANENT",
  name: "PERMANENT"
};

async function requireExistingDepartment(id) {
  const Department = await DepartmentModel.findById(id);
  if (!Department) {
    throw new AppError("Department not found", 404);
  }
  return Department;
}

async function getAssignedCountsByDepartment() {
  return EmployeeModel.countGroupedBy("department_id", {
    department_id: { notNull: true }
  });
}

async function getAssignedEmployeeCount(DepartmentId) {
  return EmployeeModel.count({
    department_id: String(DepartmentId)
  });
}

async function syncDepartmentNameForEmployees(
  DepartmentId,
  DepartmentName,
  conn
) {
  return EmployeeModel.updateMany(
    { department_id: String(DepartmentId) },
    { departmentName: DepartmentName },
    conn
  );
}

async function resolveDepartmentAssignmentForEmployee(data) {
  const departmentId = Number(data.departmentId);
  if (
    !isDepartmentCategory(data.categoryId) &&
    (!Number.isInteger(departmentId) || departmentId <= 0)
  ) {
    return null;
  }

  const Department = await DepartmentModel.findById(departmentId);
  if (!Department) {
    return "Selected Department was not found in Department Master";
  }

  data.departmentId = Number(Department.id);
  data.departmentName = Department.departmentName;
  return null;
}

async function getDepartmentEmployees(
  DepartmentId,
  { search = "", limit = null, offset = 0, page = 1 } = {}
) {
  const Department = await requireExistingDepartment(DepartmentId);
  const where = { department_id: String(Department.id) };
  const searchSpec = {
    term: search,
    columns: DEPARTMENT_EMPLOYEE_SEARCH_COLUMNS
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
    Department: {
      ...Department,
      DepartmentCode: Department.departmentCode,
      DepartmentName: Department.departmentName,
      status: Department.status === "Inactive" ? "Inactive" : "Active",
      employeeCount: totalAssigned
    },
    employees,
    pagination: buildPaginationMeta(filteredTotal, { limit, page })
  };
}

async function assignEmployeesToDepartment(DepartmentId, employeeIds = []) {
  const Department = await requireExistingDepartment(DepartmentId);

  await withTransaction(async (conn) => {
    const found = await EmployeeModel.findByIds(employeeIds, conn);
    if (found.length !== employeeIds.length) {
      throw new AppError("One or more selected employees were not found", 404);
    }

    await EmployeeModel.updateMany(
      { id: employeeIds },
      {
        categoryId: Department_CATEGORY.id,
        categoryName: Department_CATEGORY.name,
        departmentId: Number(Department.id),
        departmentName: Department.departmentName
      },
      conn
    );
  });

  return getDepartmentEmployees(Department.id);
}

async function unassignEmployeeFromDepartment(DepartmentId, employeeId) {
  const Department = await requireExistingDepartment(DepartmentId);
  const linkedEmployee = await EmployeeModel.findOne({
    id: Number(employeeId),
    department_id: String(Department.id)
  });

  if (!linkedEmployee) {
    throw new AppError("Assigned employee not found for this Department", 404);
  }

  await EmployeeModel.update(linkedEmployee.id, {
    departmentId: null,
    departmentName: "",
    categoryId: DEFAULT_NON_Department_CATEGORY.id,
    categoryName: DEFAULT_NON_Department_CATEGORY.name
  });

  return getDepartmentEmployees(Department.id);
}

module.exports = {
  getAssignedCountsByDepartment,
  getAssignedEmployeeCount,
  syncDepartmentNameForEmployees,
  resolveDepartmentAssignmentForEmployee,
  getDepartmentEmployees,
  assignEmployeesToDepartment,
  unassignEmployeeFromDepartment
};
