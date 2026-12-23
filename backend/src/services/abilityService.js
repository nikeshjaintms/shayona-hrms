const { getPool } = require("../config/db");
const {
  defineAbilityFor,
  parseConditions,
  parseFields,
  serializeAbilityRules
} = require("../ability/defineAbility");

function formatPermission(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    action: row.action,
    subject: row.subject,
    description: row.description || "",
    conditions: parseConditions(row.conditions),
    fields: parseFields(row.fields),
    inverted: Boolean(row.inverted),
    createdAt: row.created_at ?? row.createdAt ?? null,
    updatedAt: row.updated_at ?? row.updatedAt ?? null
  };
}

function formatRole(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    name: row.name,
    displayName: row.display_name ?? row.displayName ?? "",
    description: row.description || "",
    isActive:
      row.is_active !== undefined
        ? Boolean(row.is_active)
        : Boolean(row.isActive),
    createdAt: row.created_at ?? row.createdAt ?? null,
    updatedAt: row.updated_at ?? row.updatedAt ?? null
  };
}

async function getUserRoles(userId, executor = null) {
  const numId = Number(userId);
  if (!Number.isInteger(numId) || numId <= 0) return [];

  const db = executor || getPool();
  const [rows] = await db.query(
    `SELECT r.id, r.name, r.display_name, r.description, r.is_active, r.created_at, r.updated_at
     FROM user_roles ur
     INNER JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id = ? AND r.is_active = 1
     ORDER BY r.name ASC`,
    [numId]
  );

  return rows.map(formatRole);
}

async function getUserPermissions(userId, executor = null) {
  const numId = Number(userId);
  if (!Number.isInteger(numId) || numId <= 0) return [];

  const db = executor || getPool();
  const [rows] = await db.query(
    `SELECT DISTINCT p.id, p.action, p.subject, p.description, p.conditions, p.fields, p.inverted,
            p.created_at, p.updated_at
     FROM user_roles ur
     INNER JOIN roles r ON r.id = ur.role_id
     INNER JOIN role_permissions rp ON rp.role_id = r.id
     INNER JOIN permissions p ON p.id = rp.permission_id
     WHERE ur.user_id = ? AND r.is_active = 1
     ORDER BY p.inverted ASC, p.subject ASC, p.action ASC, p.id ASC`,
    [numId]
  );

  return rows.map(formatPermission);
}

async function getUserAbilityPayload(user, executor = null) {
  const userId = typeof user === "object" ? user?.id : user;
  if (!userId) {
    const emptyAbility = defineAbilityFor(null, []);
    return {
      roles: [],
      permissions: [],
      rules: [],
      ability: emptyAbility
    };
  }

  const [roles, permissions] = await Promise.all([
    getUserRoles(userId, executor),
    getUserPermissions(userId, executor)
  ]);

  const ability = defineAbilityFor(user, permissions);
  return {
    roles: roles.map((r) => r.name),
    permissions,
    rules: serializeAbilityRules(ability),
    ability
  };
}

module.exports = {
  formatRole,
  formatPermission,
  getUserRoles,
  getUserPermissions,
  getUserAbilityPayload
};
