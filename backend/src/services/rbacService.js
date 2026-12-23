const { getPool, withTransaction } = require("../config/db");
const PermissionModel = require("../models/PermissionModel");
const RoleModel = require("../models/RoleModel");
const RolePermissionModel = require("../models/RolePermissionModel");
const UserModel = require("../models/UserModel");
const UserRoleModel = require("../models/UserRoleModel");
const { AppError } = require("../utils/AppError");
const abilityService = require("./abilityService");
const authService = require("./authService");

async function ensureRoleExists(roleId, conn = null) {
  const role = await RoleModel.findById(roleId, conn);
  if (!role) throw new AppError("Role not found", 404);
  return role;
}

async function ensurePermissionExists(permissionId, conn = null) {
  const permission = await PermissionModel.findById(permissionId, conn);
  if (!permission) throw new AppError("Permission not found", 404);
  return permission;
}

async function ensureUserExists(userId, conn = null) {
  const user = await UserModel.findById(userId, conn);
  if (!user) throw new AppError("User not found", 404);
  return user;
}

function serializeNullableJson(value) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return JSON.stringify(value);
}

// ---------- Roles ----------

async function listRoles() {
  const roles = await RoleModel.findAll({ orderBy: "name ASC" });
  const pool = getPool();
  const [permCounts] = await pool.query(
    "SELECT role_id, COUNT(*) AS cnt FROM role_permissions GROUP BY role_id"
  );
  const [userCounts] = await pool.query(
    "SELECT role_id, COUNT(*) AS cnt FROM user_roles GROUP BY role_id"
  );

  const permCountMap = new Map(
    permCounts.map((r) => [String(r.role_id), Number(r.cnt || 0)])
  );
  const userCountMap = new Map(
    userCounts.map((r) => [String(r.role_id), Number(r.cnt || 0)])
  );

  return roles.map((role) => ({
    ...role,
    permissionCount: permCountMap.get(String(role.id)) || 0,
    userCount: userCountMap.get(String(role.id)) || 0
  }));
}

async function getRoleById(roleId) {
  const role = await ensureRoleExists(roleId);
  const [permissions, users] = await Promise.all([
    getRolePermissions(role.id),
    getRoleUsers(role.id)
  ]);
  return {
    ...role,
    permissions,
    users
  };
}

async function createRole(payload) {
  const existing = await RoleModel.findOne({ name: { lowerEq: payload.name } });
  if (existing) {
    throw new AppError(`Role "${payload.name}" already exists`, 409);
  }
  return RoleModel.create({
    name: payload.name,
    displayName: payload.displayName || "",
    description: payload.description || "",
    isActive: payload.isActive !== false
  });
}

async function updateRole(roleId, payload) {
  const role = await ensureRoleExists(roleId);
  if (payload.name && payload.name !== role.name) {
    const duplicate = await RoleModel.findOne({
      name: { lowerEq: payload.name }
    });
    if (duplicate && String(duplicate.id) !== String(role.id)) {
      throw new AppError(`Role "${payload.name}" already exists`, 409);
    }
  }
  return RoleModel.update(role.id, payload);
}

async function deleteRole(roleId) {
  const deleted = await RoleModel.remove(roleId);
  if (!deleted) throw new AppError("Role not found", 404);
  return deleted;
}

// ---------- Permissions ----------

async function listPermissions({ subject, action } = {}) {
  const where = {};
  if (subject) where.subject = String(subject).trim();
  if (action) where.action = String(action).trim();

  const rows = await PermissionModel.findAll({
    where,
    orderBy: "subject ASC"
  });
  return rows.map(abilityService.formatPermission);
}

async function getPermissionById(permissionId) {
  const permission = await ensurePermissionExists(permissionId);
  return abilityService.formatPermission(permission);
}

async function createPermission(payload) {
  const created = await PermissionModel.create({
    action: payload.action,
    subject: payload.subject,
    description: payload.description || "",
    conditions: serializeNullableJson(payload.conditions ?? null),
    fields: serializeNullableJson(payload.fields ?? null),
    inverted: Boolean(payload.inverted)
  });
  return abilityService.formatPermission(created);
}

async function updatePermission(permissionId, payload) {
  const existing = await ensurePermissionExists(permissionId);
  const updates = {};
  if (payload.action !== undefined) updates.action = payload.action;
  if (payload.subject !== undefined) updates.subject = payload.subject;
  if (payload.description !== undefined)
    updates.description = payload.description;
  if (payload.inverted !== undefined)
    updates.inverted = Boolean(payload.inverted);
  if (payload.conditions !== undefined) {
    updates.conditions = serializeNullableJson(payload.conditions);
  }
  if (payload.fields !== undefined) {
    updates.fields = serializeNullableJson(payload.fields);
  }

  const updated = await PermissionModel.update(existing.id, updates);
  return abilityService.formatPermission(updated);
}

async function deletePermission(permissionId) {
  const deleted = await PermissionModel.remove(permissionId);
  if (!deleted) throw new AppError("Permission not found", 404);
  return abilityService.formatPermission(deleted);
}

// ---------- Role <-> Permission Assignments ----------

async function getRolePermissions(roleId) {
  await ensureRoleExists(roleId);
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT p.id, p.action, p.subject, p.description, p.conditions, p.fields, p.inverted,
            p.created_at, p.updated_at
     FROM role_permissions rp
     INNER JOIN permissions p ON p.id = rp.permission_id
     WHERE rp.role_id = ?
     ORDER BY p.inverted ASC, p.subject ASC, p.action ASC, p.id ASC`,
    [Number(roleId)]
  );
  return rows.map(abilityService.formatPermission);
}

async function assignPermissionsToRole(roleId, permissionIds) {
  await ensureRoleExists(roleId);
  const foundPermissions = await PermissionModel.findByIds(permissionIds);
  if (foundPermissions.length !== permissionIds.length) {
    const foundSet = new Set(foundPermissions.map((p) => Number(p.id)));
    const missing = permissionIds.filter((id) => !foundSet.has(Number(id)));
    throw new AppError(`Permission(s) not found: ${missing.join(", ")}`, 404);
  }

  await withTransaction(async (conn) => {
    for (const permissionId of permissionIds) {
      const exists = await RolePermissionModel.exists(
        { roleId: Number(roleId), permissionId: Number(permissionId) },
        conn
      );
      if (!exists) {
        await RolePermissionModel.create(
          { roleId: Number(roleId), permissionId: Number(permissionId) },
          conn
        );
      }
    }
  });

  return getRolePermissions(roleId);
}

async function syncRolePermissions(roleId, permissionIds = []) {
  await ensureRoleExists(roleId);
  if (permissionIds.length > 0) {
    const foundPermissions = await PermissionModel.findByIds(permissionIds);
    if (foundPermissions.length !== permissionIds.length) {
      const foundSet = new Set(foundPermissions.map((p) => Number(p.id)));
      const missing = permissionIds.filter((id) => !foundSet.has(Number(id)));
      throw new AppError(`Permission(s) not found: ${missing.join(", ")}`, 404);
    }
  }

  await withTransaction(async (conn) => {
    await conn.query("DELETE FROM role_permissions WHERE role_id = ?", [
      Number(roleId)
    ]);
    for (const permissionId of permissionIds) {
      await RolePermissionModel.create(
        { roleId: Number(roleId), permissionId: Number(permissionId) },
        conn
      );
    }
  });

  return getRolePermissions(roleId);
}

async function removePermissionFromRole(roleId, permissionId) {
  await ensureRoleExists(roleId);
  const link = await RolePermissionModel.findOne({
    roleId: Number(roleId),
    permissionId: Number(permissionId)
  });
  if (!link) {
    throw new AppError("Permission is not assigned to this role", 404);
  }
  await RolePermissionModel.remove(link.id);
  return getRolePermissions(roleId);
}

// ---------- Role <-> User Assignments ----------

async function getRoleUsers(roleId) {
  await ensureRoleExists(roleId);
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT u.id, u.name, u.email, u.role, u.department, u.employee_id AS employeeId,
            u.is_active AS isActive, u.last_login_at AS lastLoginAt, u.created_at AS createdAt
     FROM user_roles ur
     INNER JOIN users u ON u.id = ur.user_id
     WHERE ur.role_id = ?
     ORDER BY u.name ASC`,
    [Number(roleId)]
  );
  return rows.map((row) =>
    authService.toPublicUser({
      ...row,
      isActive: Boolean(row.isActive)
    })
  );
}

async function assignUsersToRole(roleId, userIds) {
  await ensureRoleExists(roleId);
  const foundUsers = await UserModel.findByIds(userIds);
  if (foundUsers.length !== userIds.length) {
    const foundSet = new Set(foundUsers.map((u) => Number(u.id)));
    const missing = userIds.filter((id) => !foundSet.has(Number(id)));
    throw new AppError(`User(s) not found: ${missing.join(", ")}`, 404);
  }

  await withTransaction(async (conn) => {
    for (const userId of userIds) {
      const exists = await UserRoleModel.exists(
        { userId: Number(userId), roleId: Number(roleId) },
        conn
      );
      if (!exists) {
        await UserRoleModel.create(
          { userId: Number(userId), roleId: Number(roleId) },
          conn
        );
      }
    }
  });

  return getRoleUsers(roleId);
}

async function removeUserFromRole(roleId, userId) {
  await ensureRoleExists(roleId);
  const link = await UserRoleModel.findOne({
    roleId: Number(roleId),
    userId: Number(userId)
  });
  if (!link) {
    throw new AppError("User is not assigned to this role", 404);
  }
  await UserRoleModel.remove(link.id);
  return getRoleUsers(roleId);
}

// ---------- User Listing & Inspection ----------

async function listUsers(search = "") {
  const term = String(search || "")
    .trim()
    .toLowerCase();
  const rows = await UserModel.findAll({
    search: term
      ? { term, columns: ["name", "email", "department", "role"] }
      : null,
    orderBy: "name ASC"
  });
  return rows.map((user) => authService.toPublicUser(user));
}

async function getUserRolesAndPermissions(userId) {
  const user = await ensureUserExists(userId);
  const publicUser = authService.toPublicUser(user);
  const [assignedRoles, payload] = await Promise.all([
    abilityService.getUserRoles(user.id),
    abilityService.getUserAbilityPayload(publicUser)
  ]);

  return {
    user: publicUser,
    roles: assignedRoles,
    permissions: payload.permissions,
    rules: payload.rules
  };
}

module.exports = {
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
