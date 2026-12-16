const { withTransaction } = require("../config/db");
const ContractorModel = require("../models/ContractorModel");
const EmployeeModel = require("../models/EmployeeModel");
const { AppError } = require("../utils/AppError");
const { buildPaginationMeta } = require("../utils/pagination");
const {
  isContractorCategory
} = require("../utils/validators/employeeValidator");

const CONTRACTOR_EMPLOYEE_SEARCH_COLUMNS = [
  "employee_code",
  "name",
  "department_name",
  "designation_name",
  "mobile"
];

const CONTRACTOR_CATEGORY = {
  id: "03 - CONTRACTOR",
  name: "CONTRACTOR"
};

const DEFAULT_NON_CONTRACTOR_CATEGORY = {
  id: "02 - PERMANENT",
  name: "PERMANENT"
};

async function requireExistingContractor(id) {
  const contractor = await ContractorModel.findById(id);
  if (!contractor) {
    throw new AppError("Contractor not found", 404);
  }
  return contractor;
}

async function getAssignedCountsByContractor() {
  return EmployeeModel.countGroupedBy("contractor_id", {
    contractor_id: { notNull: true }
  });
}

async function getAssignedEmployeeCount(contractorId) {
  return EmployeeModel.count({
    contractor_id: Number(contractorId)
  });
}

async function syncContractorNameForEmployees(
  contractorId,
  contractorName,
  conn
) {
  return EmployeeModel.updateMany(
    { contractor_id: Number(contractorId) },
    { contractorName },
    conn
  );
}

async function resolveContractorAssignmentForEmployee(data) {
  if (!isContractorCategory(data.categoryId)) {
    data.contractorId = null;
    data.contractorName = "";
    return null;
  }

  const contractor = await ContractorModel.findById(data.contractorId);
  if (!contractor) {
    return "Selected Contractor was not found in Contractor Master";
  }

  data.contractorId = Number(contractor.id);
  data.contractorName = contractor.contractorName;
  return null;
}

async function getContractorEmployees(
  contractorId,
  { search = "", limit = null, offset = 0, page = 1 } = {}
) {
  const contractor = await requireExistingContractor(contractorId);
  const where = { contractor_id: Number(contractor.id) };
  const searchSpec = {
    term: search,
    columns: CONTRACTOR_EMPLOYEE_SEARCH_COLUMNS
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
    contractor: {
      ...contractor,
      status: contractor.status === "Inactive" ? "Inactive" : "Active",
      employeeCount: totalAssigned
    },
    employees,
    pagination: buildPaginationMeta(filteredTotal, { limit, page })
  };
}

async function assignEmployeesToContractor(contractorId, employeeIds = []) {
  const contractor = await requireExistingContractor(contractorId);

  await withTransaction(async (conn) => {
    const found = await EmployeeModel.findByIds(employeeIds, conn);
    if (found.length !== employeeIds.length) {
      throw new AppError("One or more selected employees were not found", 404);
    }

    await EmployeeModel.updateMany(
      { id: employeeIds },
      {
        categoryId: CONTRACTOR_CATEGORY.id,
        categoryName: CONTRACTOR_CATEGORY.name,
        contractorId: Number(contractor.id),
        contractorName: contractor.contractorName
      },
      conn
    );
  });

  return getContractorEmployees(contractor.id);
}

async function unassignEmployeeFromContractor(contractorId, employeeId) {
  const contractor = await requireExistingContractor(contractorId);
  const linkedEmployee = await EmployeeModel.findOne({
    id: Number(employeeId),
    contractor_id: Number(contractor.id)
  });

  if (!linkedEmployee) {
    throw new AppError("Assigned employee not found for this contractor", 404);
  }

  await EmployeeModel.update(linkedEmployee.id, {
    contractorId: null,
    contractorName: "",
    categoryId: DEFAULT_NON_CONTRACTOR_CATEGORY.id,
    categoryName: DEFAULT_NON_CONTRACTOR_CATEGORY.name
  });

  return getContractorEmployees(contractor.id);
}

module.exports = {
  getAssignedCountsByContractor,
  getAssignedEmployeeCount,
  syncContractorNameForEmployees,
  resolveContractorAssignmentForEmployee,
  getContractorEmployees,
  assignEmployeesToContractor,
  unassignEmployeeFromContractor
};
