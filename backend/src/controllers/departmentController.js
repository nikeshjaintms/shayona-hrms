const departmentService = require("../services/departmentService");
const { asyncHandler } = require("../utils/asyncHandler");
const { parsePagination } = require("../utils/pagination");
const { sendSuccess } = require("../utils/response");

const list = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await departmentService.listDepartmentsWithCounts({
    search: req.query.search || "",
    activeOnly: req.query.activeOnly === "true",
    limit,
    offset,
    page
  });
  return sendSuccess(res, result);
});

const getById = asyncHandler(async (req, res) => {
  const department = await departmentService.getDepartmentByIdOrFail(
    req.params.id
  );
  return sendSuccess(res, { department });
});

const create = asyncHandler(async (req, res) => {
  const department = await departmentService.createDepartment(
    req.validatedDepartment
  );
  return sendSuccess(
    res,
    { message: "department created successfully", department },
    201
  );
});

const update = asyncHandler(async (req, res) => {
  const department = await departmentService.updateDepartment(
    req.params.id,
    req.validatedDepartment
  );
  return sendSuccess(res, {
    message: "department updated successfully",
    department
  });
});

const remove = asyncHandler(async (req, res) => {
  const department = await departmentService.deleteDepartment(req.params.id);
  return sendSuccess(res, {
    message: "department deleted successfully",
    department
  });
});

const listEmployees = asyncHandler(async (req, res) => {
  const { limit, offset, page } = parsePagination(req.query);
  const result = await departmentService.listDepartmentEmployees(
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
  const result = await departmentService.assignEmployeesToDepartment(
    req.params.id,
    req.body.employeeIds
  );
  return sendSuccess(res, {
    message: "Employee(s) assigned to department successfully",
    ...result
  });
});

const removeEmployee = asyncHandler(async (req, res) => {
  const result = await departmentService.unassignEmployeeFromDepartment(
    req.params.id,
    req.params.employeeId
  );
  return sendSuccess(res, {
    message: "Employee unassigned from department",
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
