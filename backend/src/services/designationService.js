const { withTransaction } = require("../config/db");
const DesignationModel = require("../models/DesignationModel");
const { AppError } = require("../utils/AppError");
const { buildPaginationMeta } = require("../utils/pagination");
const employeeDesignationService = require("./employeeDesignationService");

const DESIGNATION_SEARCH_COLUMNS = ["designation_code", "designation_name"];

function formatDesignation(Designation, employeeCount = 0) {
  if (!Designation) return null;
  return {
    ...Designation,
    DesignationCode: Designation.designationCode,
    DesignationName: Designation.designationName,
    status: Designation.status === "Inactive" ? "Inactive" : "Active",
    employeeCount: Number(employeeCount || 0)
  };
}

async function listDesignationsWithCounts({
  search = "",
  activeOnly = false,
  limit = null,
  offset = 0,
  page = 1
} = {}) {
  const where = activeOnly ? { status: "Active" } : {};
  const searchSpec = { term: search, columns: DESIGNATION_SEARCH_COLUMNS };
  const [
    designations,
    allDesignations,
    filteredTotal,
    totalCount,
    activeCount,
    countsByDesignation
  ] = await Promise.all([
    DesignationModel.findAll({
      where,
      search: searchSpec,
      orderBy: "designation_code ASC",
      limit,
      offset
    }),
    DesignationModel.findAll(),
    DesignationModel.count(where, null, searchSpec),
    DesignationModel.count(),
    DesignationModel.count({ status: "Active" }),
    employeeDesignationService.getAssignedCountsByDesignation()
  ]);

  const totalAssigned = allDesignations.reduce(
    (sum, desig) => sum + Number(countsByDesignation[desig.id] || 0),
    0
  );

  return {
    designations: designations.map((designation) =>
      formatDesignation(designation, countsByDesignation[designation.id] || 0)
    ),
    pagination: buildPaginationMeta(filteredTotal, { limit, page }),
    stats: {
      total: totalCount,
      active: activeCount,
      totalAssigned
    }
  };
}

async function getDesignationByIdOrFail(id) {
  const Designation = await DesignationModel.findById(id);
  if (!Designation) {
    throw new AppError("Designation not found", 404);
  }
  const employeeCount =
    await employeeDesignationService.getAssignedEmployeeCount(Designation.id);
  return formatDesignation(Designation, employeeCount);
}

async function createDesignation(data) {
  const dup = await DesignationModel.findOne({
    designation_code: { lowerEq: data.designationCode }
  });
  if (dup) {
    throw new AppError(
      `Designation Code "${data.designationCode}" already exists`,
      409
    );
  }

  const created = await DesignationModel.create(data);
  return formatDesignation(created, 0);
}

async function updateDesignation(id, data) {
  await getDesignationByIdOrFail(id);
  const numId = Number(id);

  const dup = await DesignationModel.findOne({
    designation_code: { lowerEq: data.designationCode },
    id: { ne: numId }
  });
  if (dup) {
    throw new AppError(
      `Designation Code "${data.designationCode}" already exists`,
      409
    );
  }

  await withTransaction(async (conn) => {
    await DesignationModel.update(numId, data, conn);
    await employeeDesignationService.syncDesignationNameForEmployees(
      numId,
      data.designationName,
      conn
    );
  });

  return getDesignationByIdOrFail(numId);
}

async function deleteDesignation(id) {
  const existing = await getDesignationByIdOrFail(id);
  if (existing.employeeCount > 0) {
    throw new AppError(
      "Cannot delete Designation because employees are currently assigned to it",
      409
    );
  }

  const removed = await DesignationModel.remove(id);
  return formatDesignation(removed, 0);
}

async function listDesignationEmployees(DesignationId, options = {}) {
  return employeeDesignationService.getDesignationEmployees(
    DesignationId,
    options
  );
}

async function assignEmployeesToDesignation(DesignationId, employeeIds = []) {
  return employeeDesignationService.assignEmployeesToDesignation(
    DesignationId,
    employeeIds
  );
}

async function unassignEmployeeFromDesignation(DesignationId, employeeId) {
  return employeeDesignationService.unassignEmployeeFromDesignation(
    DesignationId,
    employeeId
  );
}

module.exports = {
  formatDesignation,
  listDesignationsWithCounts,
  getDesignationByIdOrFail,
  createDesignation,
  updateDesignation,
  deleteDesignation,
  listDesignationEmployees,
  assignEmployeesToDesignation,
  unassignEmployeeFromDesignation
};
