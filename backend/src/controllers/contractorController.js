const contractorService = require("../services/contractorService");
const { asyncHandler } = require("../utils/asyncHandler");
const { parsePagination } = require("../utils/pagination");
const { sendSuccess } = require("../utils/response");

const list = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await contractorService.listContractorsWithCounts({
    search: req.query.search || "",
    activeOnly: req.query.activeOnly === "true",
    limit,
    offset,
    page
  });
  return sendSuccess(res, result);
});

const getById = asyncHandler(async (req, res) => {
  const contractor = await contractorService.getContractorByIdOrFail(
    req.params.id
  );
  return sendSuccess(res, { contractor });
});

const create = asyncHandler(async (req, res) => {
  const contractor = await contractorService.createContractor(
    req.validatedContractor
  );
  return sendSuccess(
    res,
    { message: "Contractor created successfully", contractor },
    201
  );
});

const update = asyncHandler(async (req, res) => {
  const contractor = await contractorService.updateContractor(
    req.params.id,
    req.validatedContractor
  );
  return sendSuccess(res, {
    message: "Contractor updated successfully",
    contractor
  });
});

const remove = asyncHandler(async (req, res) => {
  const contractor = await contractorService.deleteContractor(req.params.id);
  return sendSuccess(res, {
    message: "Contractor deleted successfully",
    contractor
  });
});

const listEmployees = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await contractorService.listContractorEmployees(
    req.params.id,
    {
      search: req.query.search || "",
      limit,
      offset,
      page
    }
  );
  return sendSuccess(res, result);
});

const assignEmployees = asyncHandler(async (req, res) => {
  const result = await contractorService.assignEmployeesToContractor(
    req.params.id,
    req.body.employeeIds
  );
  return sendSuccess(res, {
    message: "Employee(s) assigned to contractor successfully",
    ...result
  });
});

const removeEmployee = asyncHandler(async (req, res) => {
  const result = await contractorService.unassignEmployeeFromContractor(
    req.params.id,
    req.params.employeeId
  );
  return sendSuccess(res, {
    message: "Employee unassigned from contractor",
    ...result
  });
});

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
  listEmployees,
  assignEmployees,
  removeEmployee
};
