const bcrypt = require("bcryptjs");
const { getPool, withTransaction } = require("../config/db");
const RoleModel = require("../models/RoleModel");
const UserModel = require("../models/UserModel");
const UserRoleModel = require("../models/UserRoleModel");
const { AppError } = require("../utils/AppError");
const { parsePagination } = require("../utils/pagination");
const authService = require("./authService");

const BCRYPT_SALT_ROUNDS = 12;

async function ensureUserExists(userId, conn = null) {
  const user = await UserModel.findById(userId, conn);
  if (!user) throw new AppError("User not found", 404);
  return user;
}

async function fetchAssignedRolesMap(userIds = [], executor = null) {
  const numericIds = [
    ...new Set(
      userIds.map((v) => Number(v)).filter((v) => Number.isInteger(v) && v > 0)
    )
  ];
  const map = new Map();
  if (numericIds.length === 0) return map;

  const db = executor || getPool();
  const placeholders = numericIds.map(() => "?").join(", ");
  const [rows] = await db.query(
    `SELECT ur.user_id, r.id, r.name, r.display_name, r.is_active
     FROM user_roles ur
     INNER JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id IN (${placeholders})
     ORDER BY r.name ASC`,
    numericIds
  );

  for (const row of rows) {
    const key = String(row.user_id);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push({
      id: String(row.id),
      name: row.name,
      displayName: row.display_name || row.name,
      isActive: Boolean(row.is_active)
    });
  }
  return map;
}

async function syncUserRolesTx(conn, userId, roleIds = []) {
  if (roleIds.length > 0) {
    const foundRoles = await RoleModel.findByIds(roleIds, conn);
    if (foundRoles.length !== roleIds.length) {
      const foundSet = new Set(foundRoles.map((r) => Number(r.id)));
      const missing = roleIds.filter((id) => !foundSet.has(Number(id)));
      throw new AppError(`Role(s) not found: ${missing.join(", ")}`, 404);
    }
  }

  await conn.query("DELETE FROM user_roles WHERE user_id = ?", [
    Number(userId)
  ]);
  for (const roleId of roleIds) {
    await UserRoleModel.create(
      { userId: Number(userId), roleId: Number(roleId) },
      conn
    );
  }
}

async function listAssignableRoles() {
  const roles = await RoleModel.findAll({ orderBy: "name ASC" });
  return roles.map((role) => ({
    id: String(role.id),
    name: role.name,
    displayName: role.displayName || role.name,
    isActive: role.isActive !== false
  }));
}

async function listUsers(query = {}) {
  const { search = "", status = "", role = "" } = query;
  const paginationParams = parsePagination(query, { defaultLimit: 10 });

  const where = {};
  if (status === "active") where.isActive = 1;
  else if (status === "inactive") where.isActive = 0;

  const cleanRole = String(role || "")
    .trim()
    .toLowerCase();
  if (cleanRole) {
    where.role = cleanRole;
  }

  const searchTerm = String(search || "").trim();
  const searchObj = searchTerm
    ? {
        term: searchTerm,
        columns: ["name", "email", "department", "employee_id"]
      }
    : null;

  const [rows, total, allCount, activeCount] = await Promise.all([
    UserModel.findAll({
      where,
      search: searchObj,
      orderBy: "name ASC",
      excludeFields: ["password_hash", "token_version"],
      limit: paginationParams.limit,
      offset: paginationParams.offset
    }),
    UserModel.count(where, null, searchObj),
    UserModel.count({}),
    UserModel.count({ isActive: 1 })
  ]);

  const roleMap = await fetchAssignedRolesMap(rows.map((u) => u.id));

  const users = rows.map((user) => ({
    ...authService.toPublicUser(user),
    assignedRoles: roleMap.get(String(user.id)) || []
  }));

  return {
    users,
    pagination: {
      total,
      page: paginationParams.page,
      limit: paginationParams.limit,
      totalPages: Math.max(1, Math.ceil(total / paginationParams.limit))
    },
    stats: {
      total: allCount,
      active: activeCount,
      inactive: Math.max(0, allCount - activeCount)
    }
  };
}

async function getUserById(userId) {
  const user = await ensureUserExists(userId);
  const roleMap = await fetchAssignedRolesMap([user.id]);
  return {
    ...authService.toPublicUser(user),
    assignedRoles: roleMap.get(String(user.id)) || []
  };
}

async function createUser(payload) {
  const duplicate = await UserModel.findOne({
    email: { lowerEq: payload.email }
  });
  if (duplicate) {
    throw new AppError(`Email "${payload.email}" is already in use`, 409);
  }

  const passwordHash = await bcrypt.hash(payload.password, BCRYPT_SALT_ROUNDS);

  const created = await withTransaction(async (conn) => {
    const user = await UserModel.create(
      {
        name: payload.name,
        email: payload.email,
        passwordHash,
        role: payload.role || "employee",
        department: payload.department || "General",
        employeeId: payload.employeeId ?? null,
        isActive: payload.isActive !== false
      },
      conn
    );

    if (Array.isArray(payload.roleIds)) {
      await syncUserRolesTx(conn, user.id, payload.roleIds);
    } else if (payload.role) {
      const matchedRole = await RoleModel.findOne(
        { name: { lowerEq: payload.role } },
        conn
      );
      if (matchedRole) {
        await UserRoleModel.create(
          { userId: Number(user.id), roleId: Number(matchedRole.id) },
          conn
        );
      }
    }

    return user;
  });

  return getUserById(created.id);
}

async function updateUser(userId, payload, actorUserId) {
  const existing = await ensureUserExists(userId);

  if (
    payload.isActive === false &&
    String(existing.id) === String(actorUserId)
  ) {
    throw new AppError("You cannot deactivate your own account", 400);
  }

  if (payload.email && payload.email !== String(existing.email).toLowerCase()) {
    const duplicate = await UserModel.findOne({
      email: { lowerEq: payload.email }
    });
    if (duplicate && String(duplicate.id) !== String(existing.id)) {
      throw new AppError(`Email "${payload.email}" is already in use`, 409);
    }
  }

  const updates = {};
  if (payload.name !== undefined) updates.name = payload.name;
  if (payload.email !== undefined) updates.email = payload.email;
  if (payload.role !== undefined) updates.role = payload.role;
  if (payload.department !== undefined) updates.department = payload.department;
  if (payload.employeeId !== undefined) updates.employeeId = payload.employeeId;
  if (payload.isActive !== undefined) updates.isActive = payload.isActive;

  let shouldBumpTokenVersion = false;
  if (payload.password) {
    updates.passwordHash = await bcrypt.hash(
      payload.password,
      BCRYPT_SALT_ROUNDS
    );
    shouldBumpTokenVersion = true;
  }
  if (payload.isActive === false && existing.isActive) {
    shouldBumpTokenVersion = true;
  }
  if (shouldBumpTokenVersion) {
    updates.tokenVersion = Number(existing.tokenVersion || 0) + 1;
  }

  await withTransaction(async (conn) => {
    if (Object.keys(updates).length > 0) {
      await UserModel.update(existing.id, updates, conn);
    }
    if (Array.isArray(payload.roleIds)) {
      await syncUserRolesTx(conn, existing.id, payload.roleIds);
    }
  });

  return getUserById(existing.id);
}

async function resetPassword(userId, newPassword) {
  const existing = await ensureUserExists(userId);
  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
  await UserModel.update(existing.id, {
    passwordHash,
    tokenVersion: Number(existing.tokenVersion || 0) + 1
  });
  return getUserById(existing.id);
}

async function assignRolesToUser(userId, roleIds) {
  await ensureUserExists(userId);
  await withTransaction(async (conn) => {
    await syncUserRolesTx(conn, userId, roleIds);
  });
  return getUserById(userId);
}

async function deleteUser(userId, actorUserId) {
  const existing = await ensureUserExists(userId);
  if (String(existing.id) === String(actorUserId)) {
    throw new AppError("You cannot delete your own account", 400);
  }
  await UserModel.remove(existing.id);
  return authService.toPublicUser(existing);
}

module.exports = {
  listAssignableRoles,
  listUsers,
  getUserById,
  createUser,
  updateUser,
  resetPassword,
  assignRolesToUser,
  deleteUser
};
