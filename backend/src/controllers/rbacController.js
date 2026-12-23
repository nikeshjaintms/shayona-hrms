const {
  ACTIONS,
  ACTION_LIST,
  SUBJECTS,
  SUBJECT_LIST
} = require("../ability/abilityConstants");
const rbacService = require("../services/rbacService");
const { asyncHandler } = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/response");

function getConstants(_req, res) {
  return sendSuccess(res, {
    actions: ACTIONS,
    actionList: ACTION_LIST,
    subjects: SUBJECTS,
    subjectList: SUBJECT_LIST
  });
}

// ---------- Roles ----------

const listRoles = asyncHandler(async (_req, res) => {
  const roles = await rbacService.listRoles();
  return sendSuccess(res, { roles });
});

const getRoleById = asyncHandler(async (req, res) => {
  const role = await rbacService.getRoleById(req.params.id);
  return sendSuccess(res, { role });
});

const createRole = asyncHandler(async (req, res) => {
  const role = await rbacService.createRole(req.validatedRole);
  return sendSuccess(res, { message: "Role created successfully", role }, 201);
});

const updateRole = asyncHandler(async (req, res) => {
  const role = await rbacService.updateRole(req.params.id, req.validatedRole);
  return sendSuccess(res, { message: "Role updated successfully", role });
});

const deleteRole = asyncHandler(async (req, res) => {
  const role = await rbacService.deleteRole(req.params.id);
  return sendSuccess(res, { message: "Role deleted successfully", role });
});

// ---------- Permissions ----------

const listPermissions = asyncHandler(async (req, res) => {
  const permissions = await rbacService.listPermissions({
    subject: req.query?.subject,
    action: req.query?.action
  });
  return sendSuccess(res, { permissions });
});

const getPermissionById = asyncHandler(async (req, res) => {
  const permission = await rbacService.getPermissionById(req.params.id);
  return sendSuccess(res, { permission });
});

const createPermission = asyncHandler(async (req, res) => {
  const permission = await rbacService.createPermission(
    req.validatedPermission
  );
  return sendSuccess(
    res,
    { message: "Permission created successfully", permission },
    201
  );
});

const updatePermission = asyncHandler(async (req, res) => {
  const permission = await rbacService.updatePermission(
    req.params.id,
    req.validatedPermission
  );
  return sendSuccess(res, {
    message: "Permission updated successfully",
    permission
  });
});

const deletePermission = asyncHandler(async (req, res) => {
  const permission = await rbacService.deletePermission(req.params.id);
  return sendSuccess(res, {
    message: "Permission deleted successfully",
    permission
  });
});

// ---------- Role <-> Permission ----------

const getRolePermissions = asyncHandler(async (req, res) => {
  const permissions = await rbacService.getRolePermissions(req.params.id);
  return sendSuccess(res, { permissions });
});

const assignPermissionsToRole = asyncHandler(async (req, res) => {
  const permissions = await rbacService.assignPermissionsToRole(
    req.params.id,
    req.validatedPermissionIds
  );
  return sendSuccess(res, {
    message: "Permissions assigned to role successfully",
    permissions
  });
});

const syncRolePermissions = asyncHandler(async (req, res) => {
  const permissions = await rbacService.syncRolePermissions(
    req.params.id,
    req.validatedPermissionIds
  );
  return sendSuccess(res, {
    message: "Role permissions updated successfully",
    permissions
  });
});

const removePermissionFromRole = asyncHandler(async (req, res) => {
  const permissions = await rbacService.removePermissionFromRole(
    req.params.id,
    req.params.permissionId
  );
  return sendSuccess(res, {
    message: "Permission removed from role successfully",
    permissions
  });
});

// ---------- Role <-> User ----------

const getRoleUsers = asyncHandler(async (req, res) => {
  const users = await rbacService.getRoleUsers(req.params.id);
  return sendSuccess(res, { users });
});

const assignUsersToRole = asyncHandler(async (req, res) => {
  const users = await rbacService.assignUsersToRole(
    req.params.id,
    req.validatedUserIds
  );
  return sendSuccess(res, {
    message: "Users assigned to role successfully",
    users
  });
});

const removeUserFromRole = asyncHandler(async (req, res) => {
  const users = await rbacService.removeUserFromRole(
    req.params.id,
    req.params.userId
  );
  return sendSuccess(res, {
    message: "User removed from role successfully",
    users
  });
});

// ---------- User Listing & Inspection ----------

const listUsers = asyncHandler(async (req, res) => {
  const users = await rbacService.listUsers(req.query?.search);
  return sendSuccess(res, { users });
});

const getUserRolesAndPermissions = asyncHandler(async (req, res) => {
  const result = await rbacService.getUserRolesAndPermissions(
    req.params.userId
  );
  return sendSuccess(res, result);
});

module.exports = {
  getConstants,
  listRoles,
  getRoleById,
  createRole,
  updateRole,
  deleteRole,
  listPermissions,
  getPermissionById,
  createPermission,
  updatePermission,
  deletePermission,
  getRolePermissions,
  assignPermissionsToRole,
  syncRolePermissions,
  removePermissionFromRole,
  getRoleUsers,
  assignUsersToRole,
  removeUserFromRole,
  listUsers,
  getUserRolesAndPermissions
};
