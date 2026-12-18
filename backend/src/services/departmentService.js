const { withTransaction } = require("../config/db");
const DepartmentModel = require("../models/DepartmentModel");
const { AppError } = require("../utils/AppError");
const { buildPaginationMeta } = require("../utils/pagination");
const employeeDepartmentService = require("./employeeDepartmentService");

const Department_SEARCH_COLUMNS = ["department_code", "department_name"];

function formatDepartment(Department, employeeCount = 0) {
  if (!Department) return null;
  return {
    ...Department,
    DepartmentCode: Department.departmentCode,
    DepartmentName: Department.departmentName,
    status: Department.status === "Inactive" ? "Inactive" : "Active",
    employeeCount: Number(employeeCount || 0)
  };
}

async function listDepartmentsWithCounts({
  search = "",
  activeOnly = false,
  limit = null,
  offset = 0,
  page = 1
} = {}) {
  const where = activeOnly ? { status: "Active" } : {};
  const searchSpec = { term: search, columns: Department_SEARCH_COLUMNS };
  const [
    Departments,
    allDepartmentIds,
    filteredTotal,
    totalCount,
    activeCount,
    countsByDepartment
  ] = await Promise.all([
    DepartmentModel.findAll({
      where,
      search: searchSpec,
      orderBy: "department_code ASC",
      limit,
      offset
    }),
    DepartmentModel.findAll(),
    DepartmentModel.count(where, null, searchSpec),
    DepartmentModel.count(),
    DepartmentModel.count({ status: "Active" }),
    employeeDepartmentService.getAssignedCountsByDepartment()
  ]);

  const totalAssigned = allDepartmentIds.reduce(
    (sum, dept) => sum + Number(countsByDepartment[dept.id] || 0),
    0
  );

  return {
    departments: Departments.map((Department) =>
      formatDepartment(Department, countsByDepartment[Department.id] || 0)
    ),
    pagination: buildPaginationMeta(filteredTotal, { limit, page }),
    stats: {
      total: totalCount,
      active: activeCount,
      totalAssigned
    }
  };
}

async function getDepartmentByIdOrFail(id) {
  const Department = await DepartmentModel.findById(id);
  if (!Department) {
    throw new AppError("Department not found", 404);
  }
  const employeeCount =
    await employeeDepartmentService.getAssignedEmployeeCount(Department.id);
  return formatDepartment(Department, employeeCount);
}

async function createDepartment(data) {
  const dup = await DepartmentModel.findOne({
    department_code: { lowerEq: data.departmentCode }
  });
  if (dup) {
    throw new AppError(
      `Department Code "${data.departmentCode}" already exists`,
      409
    );
  }

  const created = await DepartmentModel.create(data);
  return formatDepartment(created, 0);
}

async function updateDepartment(id, data) {
  await getDepartmentByIdOrFail(id);
  const numId = Number(id);

  const dup = await DepartmentModel.findOne({
    department_code: { lowerEq: data.departmentCode },
    id: { ne: numId }
  });
  if (dup) {
    throw new AppError(
      `Department Code "${data.departmentCode}" already exists`,
      409
    );
  }

  await withTransaction(async (conn) => {
    await DepartmentModel.update(numId, data, conn);
    await employeeDepartmentService.syncDepartmentNameForEmployees(
      numId,
      data.departmentName,
      conn
    );
  });

  return getDepartmentByIdOrFail(numId);
}

async function deleteDepartment(id) {
  const existing = await getDepartmentByIdOrFail(id);
  if (existing.employeeCount > 0) {
    throw new AppError(
      "Cannot delete Department because employees are currently assigned to it",
      409
    );
  }

  const removed = await DepartmentModel.remove(id);
  return formatDepartment(removed, 0);
}

async function listDepartmentEmployees(DepartmentId, options = {}) {
  return employeeDepartmentService.getDepartmentEmployees(
    DepartmentId,
    options
  );
}

async function assignEmployeesToDepartment(DepartmentId, employeeIds = []) {
  return employeeDepartmentService.assignEmployeesToDepartment(
    DepartmentId,
    employeeIds
  );
}

async function unassignEmployeeFromDepartment(DepartmentId, employeeId) {
  return employeeDepartmentService.unassignEmployeeFromDepartment(
    DepartmentId,
    employeeId
  );
}

module.exports = {
  formatDepartment,
  listDepartmentsWithCounts,
  getDepartmentByIdOrFail,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  listDepartmentEmployees,
  assignEmployeesToDepartment,
  unassignEmployeeFromDepartment
};
