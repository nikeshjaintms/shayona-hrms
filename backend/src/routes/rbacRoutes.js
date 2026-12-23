const express = require("express");
const rbacController = require("../controllers/rbacController");
const { requireAuth, requireRole } = require("../middlewares/authMiddleware");
const {
  validatePositiveIntParam
} = require("../middlewares/validateMiddleware");
const {
  validateAssignPermissionsBody,
  validateSyncPermissionsBody,
  validateAssignUsersBody,
  validatePermissionCreate,
  validatePermissionUpdate,
  validateRoleCreate,
  validateRoleUpdate
} = require("../utils/validators/rbacValidator");

const router = express.Router();

// Manage roles & permissions manually (Admin only by default until CASL rules are assigned)
router.use(requireAuth, requireRole("admin"));

router.get("/constants", rbacController.getConstants);

// Roles CRUD
router.get("/roles", rbacController.listRoles);
router.get(
  "/roles/:id",
  validatePositiveIntParam("id"),
  rbacController.getRoleById
);
router.post("/roles", validateRoleCreate, rbacController.createRole);
router.put(
  "/roles/:id",
  validatePositiveIntParam("id"),
  validateRoleUpdate,
  rbacController.updateRole
);
router.delete(
  "/roles/:id",
  validatePositiveIntParam("id"),
  rbacController.deleteRole
);

// Role <-> Permission assignments
router.get(
  "/roles/:id/permissions",
  validatePositiveIntParam("id"),
  rbacController.getRolePermissions
);
router.post(
  "/roles/:id/permissions",
  validatePositiveIntParam("id"),
  validateAssignPermissionsBody,
  rbacController.assignPermissionsToRole
);
router.put(
  "/roles/:id/permissions",
  validatePositiveIntParam("id"),
  validateSyncPermissionsBody,
  rbacController.syncRolePermissions
);
router.delete(
  "/roles/:id/permissions/:permissionId",
  validatePositiveIntParam("id"),
  validatePositiveIntParam("permissionId"),
  rbacController.removePermissionFromRole
);

// Role <-> User assignments
router.get(
  "/roles/:id/users",
  validatePositiveIntParam("id"),
  rbacController.getRoleUsers
);
router.post(
  "/roles/:id/users",
  validatePositiveIntParam("id"),
  validateAssignUsersBody,
  rbacController.assignUsersToRole
);
router.delete(
  "/roles/:id/users/:userId",
  validatePositiveIntParam("id"),
  validatePositiveIntParam("userId"),
  rbacController.removeUserFromRole
);

// Permissions CRUD
router.get("/permissions", rbacController.listPermissions);
router.get(
  "/permissions/:id",
  validatePositiveIntParam("id"),
  rbacController.getPermissionById
);
router.post(
  "/permissions",
  validatePermissionCreate,
  rbacController.createPermission
);
router.put(
  "/permissions/:id",
  validatePositiveIntParam("id"),
  validatePermissionUpdate,
  rbacController.updatePermission
);
router.delete(
  "/permissions/:id",
  validatePositiveIntParam("id"),
  rbacController.deletePermission
);

// List users & inspect a user's assigned roles and effective CASL rules
router.get("/users", rbacController.listUsers);
router.get(
  "/users/:userId/roles",
  validatePositiveIntParam("userId"),
  rbacController.getUserRolesAndPermissions
);
router.get(
  "/users/:userId/permissions",
  validatePositiveIntParam("userId"),
  rbacController.getUserRolesAndPermissions
);

module.exports = router;
