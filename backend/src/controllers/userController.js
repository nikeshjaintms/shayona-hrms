const userService = require("../services/userService");
const { asyncHandler } = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/response");

const listAssignableRoles = asyncHandler(async (_req, res) => {
  const roles = await userService.listAssignableRoles();
  return sendSuccess(res, { roles });
});

const list = asyncHandler(async (req, res) => {
  const result = await userService.listUsers(req.query);
  return sendSuccess(res, result);
});

const getById = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.params.id);
  return sendSuccess(res, { user });
});

const create = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.validatedUser);
  return sendSuccess(res, { message: "User created successfully", user }, 201);
});

const update = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(
    req.params.id,
    req.validatedUser,
    req.user.id
  );
  return sendSuccess(res, { message: "User updated successfully", user });
});

const resetPassword = asyncHandler(async (req, res) => {
  const user = await userService.resetPassword(
    req.params.id,
    req.validatedPasswordReset.newPassword
  );
  return sendSuccess(res, {
    message: "Password reset successfully",
    user
  });
});

const assignRoles = asyncHandler(async (req, res) => {
  const user = await userService.assignRolesToUser(
    req.params.id,
    req.validatedRoleIds
  );
  return sendSuccess(res, {
    message: "User roles updated successfully",
    user
  });
});

const remove = asyncHandler(async (req, res) => {
  const user = await userService.deleteUser(req.params.id, req.user.id);
  return sendSuccess(res, { message: "User deleted successfully", user });
});

module.exports = {
  listAssignableRoles,
  list,
  getById,
  create,
  update,
  resetPassword,
  assignRoles,
  remove
};
