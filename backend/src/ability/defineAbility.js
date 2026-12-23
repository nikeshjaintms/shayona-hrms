const { AbilityBuilder, createMongoAbility } = require("@casl/ability");

function parseConditions(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return Object.keys(value).length > 0 ? value : null;
}

function parseFields(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(value)) return null;
  const cleaned = value
    .map((item) => String(item || "").trim())
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : null;
}

function interpolateValue(value, user) {
  if (typeof value === "string") {
    return value.replace(
      /\{\{user\.(id|email|role|department|employeeId)\}\}/g,
      (_match, key) => {
        const resolved = user?.[key];
        return resolved === undefined || resolved === null
          ? ""
          : String(resolved);
      }
    );
  }
  if (Array.isArray(value)) {
    return value.map((item) => interpolateValue(item, user));
  }
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = interpolateValue(entry, user);
    }
    return out;
  }
  return value;
}

function applyPermissionRule(register, perm, user) {
  const action = String(perm.action || "").trim();
  const subject = String(perm.subject || "").trim();
  if (!action || !subject) return;

  const fields = parseFields(perm.fields);
  const rawConditions = parseConditions(perm.conditions);
  const conditions = rawConditions
    ? interpolateValue(rawConditions, user)
    : null;

  if (fields && conditions) {
    register(action, subject, fields, conditions);
  } else if (fields) {
    register(action, subject, fields);
  } else if (conditions) {
    register(action, subject, conditions);
  } else {
    register(action, subject);
  }
}

/**
 * Builds a CASL MongoAbility strictly from the permission rows assigned to a user.
 * No roles or permissions are hardcoded here; assign them manually via DB or /api/rbac.
 */
function defineAbilityFor(user, permissions = []) {
  const { can, cannot, build } = new AbilityBuilder(createMongoAbility);
  const list = Array.isArray(permissions) ? permissions : [];

  // Apply explicit allow rules first, then deny (inverted) rules so denies take precedence
  for (const perm of list) {
    if (perm && !perm.inverted) {
      applyPermissionRule(can, perm, user);
    }
  }
  for (const perm of list) {
    if (perm && perm.inverted) {
      applyPermissionRule(cannot, perm, user);
    }
  }

  return build();
}

function serializeAbilityRules(ability) {
  if (!ability || !Array.isArray(ability.rules)) return [];
  return ability.rules;
}

module.exports = {
  defineAbilityFor,
  serializeAbilityRules,
  parseConditions,
  parseFields
};
