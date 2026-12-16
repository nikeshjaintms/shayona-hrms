const { withTransaction } = require("../config/db");
const ContractorModel = require("../models/ContractorModel");
const { AppError } = require("../utils/AppError");
const { buildPaginationMeta } = require("../utils/pagination");
const employeeContractorService = require("./employeeContractorService");

const CONTRACTOR_SEARCH_COLUMNS = [
  "contractor_code",
  "contractor_name",
  "contact_person",
  "mobile"
];

function formatContractor(contractor, employeeCount = 0) {
  if (!contractor) return null;
  return {
    ...contractor,
    status: contractor.status === "Inactive" ? "Inactive" : "Active",
    employeeCount: Number(employeeCount || 0)
  };
}

async function listContractorsWithCounts({
  search = "",
  activeOnly = false,
  limit = null,
  offset = 0,
  page = 1
} = {}) {
  const where = activeOnly ? { status: "Active" } : {};
  const searchSpec = { term: search, columns: CONTRACTOR_SEARCH_COLUMNS };
  const [
    contractors,
    filteredTotal,
    totalCount,
    activeCount,
    countsByContractor
  ] = await Promise.all([
    ContractorModel.findAll({
      where,
      search: searchSpec,
      orderBy: "contractor_code ASC",
      limit,
      offset
    }),
    ContractorModel.count(where, null, searchSpec),
    ContractorModel.count(),
    ContractorModel.count({ status: "Active" }),
    employeeContractorService.getAssignedCountsByContractor()
  ]);

  const totalAssigned = Object.values(countsByContractor).reduce(
    (sum, count) => sum + Number(count || 0),
    0
  );

  return {
    contractors: contractors.map((contractor) =>
      formatContractor(contractor, countsByContractor[contractor.id] || 0)
    ),
    pagination: buildPaginationMeta(filteredTotal, { limit, page }),
    stats: {
      total: totalCount,
      active: activeCount,
      totalAssigned
    }
  };
}

async function getContractorByIdOrFail(id) {
  const contractor = await ContractorModel.findById(id);
  if (!contractor) {
    throw new AppError("Contractor not found", 404);
  }
  const employeeCount =
    await employeeContractorService.getAssignedEmployeeCount(contractor.id);
  return formatContractor(contractor, employeeCount);
}

async function createContractor(data) {
  const dup = await ContractorModel.findOne({
    contractor_code: { lowerEq: data.contractorCode }
  });
  if (dup) {
    throw new AppError(
      `Contractor Code "${data.contractorCode}" already exists`,
      409
    );
  }

  const created = await ContractorModel.create(data);
  return formatContractor(created, 0);
}

async function updateContractor(id, data) {
  await getContractorByIdOrFail(id);
  const numId = Number(id);

  const dup = await ContractorModel.findOne({
    contractor_code: { lowerEq: data.contractorCode },
    id: { ne: numId }
  });
  if (dup) {
    throw new AppError(
      `Contractor Code "${data.contractorCode}" already exists`,
      409
    );
  }

  await withTransaction(async (conn) => {
    await ContractorModel.update(numId, data, conn);
    await employeeContractorService.syncContractorNameForEmployees(
      numId,
      data.contractorName,
      conn
    );
  });

  return getContractorByIdOrFail(numId);
}

async function deleteContractor(id) {
  const existing = await getContractorByIdOrFail(id);
  if (existing.employeeCount > 0) {
    throw new AppError(
      "Cannot delete contractor because employees are currently assigned to it",
      409
    );
  }

  const removed = await ContractorModel.remove(id);
  return formatContractor(removed, 0);
}

async function listContractorEmployees(contractorId, options = {}) {
  return employeeContractorService.getContractorEmployees(
    contractorId,
    options
  );
}

async function assignEmployeesToContractor(contractorId, employeeIds = []) {
  return employeeContractorService.assignEmployeesToContractor(
    contractorId,
    employeeIds
  );
}

async function unassignEmployeeFromContractor(contractorId, employeeId) {
  return employeeContractorService.unassignEmployeeFromContractor(
    contractorId,
    employeeId
  );
}

module.exports = {
  formatContractor,
  listContractorsWithCounts,
  getContractorByIdOrFail,
  createContractor,
  updateContractor,
  deleteContractor,
  listContractorEmployees,
  assignEmployeesToContractor,
  unassignEmployeeFromContractor
};
