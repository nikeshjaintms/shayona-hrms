const designationService = require("../services/designationService");
const { asyncHandler } = require("../utils/asyncHandler");
const { parsePagination } = require("../utils/pagination");
const { sendSuccess } = require("../utils/response");

const list = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await designationService.listDesignationsWithCounts({
    search: req.query.search || "",
    activeOnly: req.query.activeOnly === "true",
    limit,
    offset,
    page
  });
  return sendSuccess(res, result);
});

const getById = asyncHandler(async (req, res) => {
  const designation = await designationService.getDesignationByIdOrFail(
    req.params.id
  );
  return sendSuccess(res, { designation });
});

const create = asyncHandler(async (req, res) => {
  const designation = await designationService.createDesignation(
    req.validatedDesignation
  );
  return sendSuccess(
    res,
    { message: "designation created successfully", designation },
    201
  );
});

const update = asyncHandler(async (req, res) => {
  const designation = await designationService.updateDesignation(
    req.params.id,
    req.validatedDesignation
  );
  return sendSuccess(res, {
    message: "designation updated successfully",
    designation
  });
});

const remove = asyncHandler(async (req, res) => {
  const designation = await designationService.deleteDesignation(req.params.id);
  return sendSuccess(res, {
    message: "designation deleted successfully",
    designation
  });
});

const listEmployees = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await designationService.listDesignationEmployees(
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
  const result = await designationService.assignEmployeesToDesignation(
    req.params.id,
    req.body.employeeIds
  );
  return sendSuccess(res, {
    message: "Employee(s) assigned to designation successfully",
    ...result
  });
});

const removeEmployee = asyncHandler(async (req, res) => {
  const result = await designationService.unassignEmployeeFromDesignation(
    req.params.id,
    req.params.employeeId
  );
  return sendSuccess(res, {
    message: "Employee unassigned from designation",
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
