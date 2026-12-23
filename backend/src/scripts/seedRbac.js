const { connectDatabase, getPool, closePool } = require("../config/db");
const { runMigrations } = require("../config/migrator");
const { logger } = require("../config/logger");
const { ACTIONS, SUBJECTS } = require("../ability/abilityConstants");

const ROLE_SEEDS = [
  {
    name: "admin",
    displayName: "Administrator",
    description: "Full access to all modules, settings, roles, and permissions",
    isActive: true
  },
  {
    name: "hr",
    displayName: "HR Manager",
    description:
      "Manage masters, employees, rosters, attendance, payroll, and DigiLocker",
    isActive: true
  },
  {
    name: "employee",
    displayName: "Employee",
    description:
      "Read-only access to workforce directory/masters and personal account",
    isActive: true
  }
];

const PERMISSION_SEEDS = [
  // Wildcard super-admin rule
  {
    action: ACTIONS.MANAGE,
    subject: SUBJECTS.ALL,
    description: "Full access to all modules and actions"
  },

  // Department Master
  {
    action: ACTIONS.READ,
    subject: SUBJECTS.DEPARTMENT,
    description: "View departments"
  },
  {
    action: ACTIONS.CREATE,
    subject: SUBJECTS.DEPARTMENT,
    description: "Create departments"
  },
  {
    action: ACTIONS.UPDATE,
    subject: SUBJECTS.DEPARTMENT,
    description: "Update departments"
  },
  {
    action: ACTIONS.DELETE,
    subject: SUBJECTS.DEPARTMENT,
    description: "Delete departments"
  },
  {
    action: ACTIONS.ASSIGN,
    subject: SUBJECTS.DEPARTMENT,
    description: "Assign/remove employees in departments"
  },

  // Designation Master
  {
    action: ACTIONS.READ,
    subject: SUBJECTS.DESIGNATION,
    description: "View designations"
  },
  {
    action: ACTIONS.CREATE,
    subject: SUBJECTS.DESIGNATION,
    description: "Create designations"
  },
  {
    action: ACTIONS.UPDATE,
    subject: SUBJECTS.DESIGNATION,
    description: "Update designations"
  },
  {
    action: ACTIONS.DELETE,
    subject: SUBJECTS.DESIGNATION,
    description: "Delete designations"
  },
  {
    action: ACTIONS.ASSIGN,
    subject: SUBJECTS.DESIGNATION,
    description: "Assign/remove employees in designations"
  },

  // Contractor Master
  {
    action: ACTIONS.READ,
    subject: SUBJECTS.CONTRACTOR,
    description: "View contractors"
  },
  {
    action: ACTIONS.CREATE,
    subject: SUBJECTS.CONTRACTOR,
    description: "Create contractors"
  },
  {
    action: ACTIONS.UPDATE,
    subject: SUBJECTS.CONTRACTOR,
    description: "Update contractors"
  },
  {
    action: ACTIONS.DELETE,
    subject: SUBJECTS.CONTRACTOR,
    description: "Delete contractors"
  },
  {
    action: ACTIONS.ASSIGN,
    subject: SUBJECTS.CONTRACTOR,
    description: "Assign/remove employees in contractors"
  },

  // Employee Master
  {
    action: ACTIONS.READ,
    subject: SUBJECTS.EMPLOYEE,
    description: "View employees"
  },
  {
    action: ACTIONS.CREATE,
    subject: SUBJECTS.EMPLOYEE,
    description: "Create employees"
  },
  {
    action: ACTIONS.UPDATE,
    subject: SUBJECTS.EMPLOYEE,
    description: "Update employees"
  },
  {
    action: ACTIONS.DELETE,
    subject: SUBJECTS.EMPLOYEE,
    description: "Delete employees"
  },
  {
    action: ACTIONS.IMPORT,
    subject: SUBJECTS.EMPLOYEE,
    description: "Import employees"
  },
  {
    action: ACTIONS.EXPORT,
    subject: SUBJECTS.EMPLOYEE,
    description: "Export employees"
  },

  // Shift Rosters
  {
    action: ACTIONS.READ,
    subject: SUBJECTS.ROSTER,
    description: "View shift rosters"
  },
  {
    action: ACTIONS.CREATE,
    subject: SUBJECTS.ROSTER,
    description: "Create shift rosters"
  },
  {
    action: ACTIONS.UPDATE,
    subject: SUBJECTS.ROSTER,
    description: "Update shift rosters"
  },
  {
    action: ACTIONS.DELETE,
    subject: SUBJECTS.ROSTER,
    description: "Delete shift rosters"
  },

  // Attendance
  {
    action: ACTIONS.READ,
    subject: SUBJECTS.ATTENDANCE,
    description: "View attendance"
  },
  {
    action: ACTIONS.CREATE,
    subject: SUBJECTS.ATTENDANCE,
    description: "Add manual attendance"
  },
  {
    action: ACTIONS.UPDATE,
    subject: SUBJECTS.ATTENDANCE,
    description: "Update attendance punches"
  },
  {
    action: ACTIONS.DELETE,
    subject: SUBJECTS.ATTENDANCE,
    description: "Delete attendance punches"
  },
  {
    action: ACTIONS.IMPORT,
    subject: SUBJECTS.ATTENDANCE,
    description: "Import attendance files"
  },
  {
    action: ACTIONS.EXPORT,
    subject: SUBJECTS.ATTENDANCE,
    description: "Export attendance reports"
  },

  // Salary
  {
    action: ACTIONS.READ,
    subject: SUBJECTS.SALARY,
    description: "View salaries and slips"
  },
  {
    action: ACTIONS.CREATE,
    subject: SUBJECTS.SALARY,
    description: "Create salary structures, bonuses, increments, and transfers"
  },
  {
    action: ACTIONS.UPDATE,
    subject: SUBJECTS.SALARY,
    description: "Update salary structures"
  },
  {
    action: ACTIONS.DELETE,
    subject: SUBJECTS.SALARY,
    description: "Delete salary records"
  },
  {
    action: ACTIONS.EXPORT,
    subject: SUBJECTS.SALARY,
    description: "Export salary PDFs and Excel reports"
  },

  // DigiLocker
  {
    action: ACTIONS.READ,
    subject: SUBJECTS.LOCKER,
    description: "View locker documents and logs"
  },
  {
    action: ACTIONS.CREATE,
    subject: SUBJECTS.LOCKER,
    description: "Upload locker documents"
  },
  {
    action: ACTIONS.UPDATE,
    subject: SUBJECTS.LOCKER,
    description: "Update locker document metadata or password"
  },
  {
    action: ACTIONS.DELETE,
    subject: SUBJECTS.LOCKER,
    description: "Delete locker documents"
  },
  {
    action: ACTIONS.VERIFY,
    subject: SUBJECTS.LOCKER,
    description: "Verify locker audit chain integrity"
  },

  // Profile
  {
    action: ACTIONS.READ,
    subject: SUBJECTS.PROFILE,
    description: "View own profile"
  },
  {
    action: ACTIONS.UPDATE,
    subject: SUBJECTS.PROFILE,
    description: "Update own profile"
  },

  // Access Control (Roles, Permissions, Users)
  { action: ACTIONS.READ, subject: SUBJECTS.ROLE, description: "View roles" },
  {
    action: ACTIONS.CREATE,
    subject: SUBJECTS.ROLE,
    description: "Create roles"
  },
  {
    action: ACTIONS.UPDATE,
    subject: SUBJECTS.ROLE,
    description: "Update roles"
  },
  {
    action: ACTIONS.DELETE,
    subject: SUBJECTS.ROLE,
    description: "Delete roles"
  },
  {
    action: ACTIONS.ASSIGN,
    subject: SUBJECTS.ROLE,
    description: "Assign permissions and users to roles"
  },

  {
    action: ACTIONS.READ,
    subject: SUBJECTS.PERMISSION,
    description: "View permissions"
  },
  {
    action: ACTIONS.CREATE,
    subject: SUBJECTS.PERMISSION,
    description: "Create permissions"
  },
  {
    action: ACTIONS.UPDATE,
    subject: SUBJECTS.PERMISSION,
    description: "Update permissions"
  },
  {
    action: ACTIONS.DELETE,
    subject: SUBJECTS.PERMISSION,
    description: "Delete permissions"
  },

  { action: ACTIONS.READ, subject: SUBJECTS.USER, description: "View users" },
  {
    action: ACTIONS.CREATE,
    subject: SUBJECTS.USER,
    description: "Create users"
  },
  {
    action: ACTIONS.UPDATE,
    subject: SUBJECTS.USER,
    description: "Update users"
  },
  {
    action: ACTIONS.DELETE,
    subject: SUBJECTS.USER,
    description: "Delete users"
  },
  {
    action: ACTIONS.ASSIGN,
    subject: SUBJECTS.USER,
    description: "Assign roles to users"
  }
];

const permKey = (action, subject) => `${action}:${subject}`;

const HR_PERMISSION_KEYS = new Set(
  [
    SUBJECTS.DEPARTMENT,
    SUBJECTS.DESIGNATION,
    SUBJECTS.CONTRACTOR,
    SUBJECTS.EMPLOYEE,
    SUBJECTS.ROSTER,
    SUBJECTS.ATTENDANCE,
    SUBJECTS.SALARY,
    SUBJECTS.LOCKER,
    SUBJECTS.PROFILE
  ].flatMap((subject) =>
    PERMISSION_SEEDS.filter((p) => p.subject === subject).map((p) =>
      permKey(p.action, p.subject)
    )
  )
);

const EMPLOYEE_PERMISSION_KEYS = new Set([
  permKey(ACTIONS.READ, SUBJECTS.DEPARTMENT),
  permKey(ACTIONS.READ, SUBJECTS.DESIGNATION),
  permKey(ACTIONS.READ, SUBJECTS.CONTRACTOR),
  permKey(ACTIONS.READ, SUBJECTS.EMPLOYEE),
  permKey(ACTIONS.READ, SUBJECTS.ROSTER),
  permKey(ACTIONS.READ, SUBJECTS.LOCKER),
  permKey(ACTIONS.CREATE, SUBJECTS.LOCKER),
  permKey(ACTIONS.UPDATE, SUBJECTS.LOCKER),
  permKey(ACTIONS.DELETE, SUBJECTS.LOCKER),
  permKey(ACTIONS.READ, SUBJECTS.PROFILE),
  permKey(ACTIONS.UPDATE, SUBJECTS.PROFILE)
]);

async function upsertRole(pool, role) {
  const [existing] = await pool.query(
    "SELECT id FROM roles WHERE LOWER(name) = LOWER(?) LIMIT 1",
    [role.name]
  );
  if (existing.length > 0) {
    return existing[0].id;
  }
  const [result] = await pool.query(
    "INSERT INTO roles (name, display_name, description, is_active) VALUES (?, ?, ?, ?)",
    [role.name, role.displayName, role.description, role.isActive ? 1 : 0]
  );
  return result.insertId;
}

async function upsertPermission(pool, perm) {
  const [existing] = await pool.query(
    `SELECT id FROM permissions
     WHERE action = ? AND subject = ? AND conditions IS NULL AND fields IS NULL AND inverted = 0
     LIMIT 1`,
    [perm.action, perm.subject]
  );
  if (existing.length > 0) {
    return existing[0].id;
  }
  const [result] = await pool.query(
    `INSERT INTO permissions (action, subject, description, conditions, fields, inverted)
     VALUES (?, ?, ?, NULL, NULL, 0)`,
    [perm.action, perm.subject, perm.description || ""]
  );
  return result.insertId;
}

async function linkRolePermission(pool, roleId, permissionId) {
  const [result] = await pool.query(
    `INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)`,
    [roleId, permissionId]
  );
  return result.affectedRows > 0;
}

async function linkUserRole(pool, userId, roleId) {
  const [result] = await pool.query(
    `INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)`,
    [userId, roleId]
  );
  return result.affectedRows > 0;
}

async function seedRbac() {
  const pool = getPool();

  const roleIds = {};
  for (const role of ROLE_SEEDS) {
    roleIds[role.name] = await upsertRole(pool, role);
  }

  const permissionMap = new Map();
  for (const perm of PERMISSION_SEEDS) {
    const id = await upsertPermission(pool, perm);
    permissionMap.set(permKey(perm.action, perm.subject), id);
  }

  let rolePermLinksCreated = 0;

  // Admin gets ALL permissions (including manage:all and every granular permission)
  const [allPermRows] = await pool.query("SELECT id FROM permissions");
  for (const row of allPermRows) {
    if (await linkRolePermission(pool, roleIds.admin, row.id)) {
      rolePermLinksCreated += 1;
    }
  }

  // HR role permissions
  for (const key of HR_PERMISSION_KEYS) {
    const permId = permissionMap.get(key);
    if (permId && (await linkRolePermission(pool, roleIds.hr, permId))) {
      rolePermLinksCreated += 1;
    }
  }

  // Employee role permissions
  for (const key of EMPLOYEE_PERMISSION_KEYS) {
    const permId = permissionMap.get(key);
    if (permId && (await linkRolePermission(pool, roleIds.employee, permId))) {
      rolePermLinksCreated += 1;
    }
  }

  // Assign matching roles to existing users based on users.role
  const [users] = await pool.query("SELECT id, email, role FROM users");
  let userRoleLinksCreated = 0;
  for (const user of users) {
    const roleName = String(user.role || "")
      .trim()
      .toLowerCase();
    const roleId = roleIds[roleName];
    if (roleId && (await linkUserRole(pool, user.id, roleId))) {
      userRoleLinksCreated += 1;
    }
  }

  return {
    roles: Object.keys(roleIds).length,
    permissions: permissionMap.size,
    totalPermissionsInDb: allPermRows.length,
    rolePermLinksCreated,
    userRoleLinksCreated,
    usersProcessed: users.length
  };
}

async function main() {
  try {
    await connectDatabase();
    await runMigrations();
    const summary = await seedRbac();
    logger.info(
      summary,
      "Seeded RBAC roles, permissions, and user assignments"
    );
    console.log("RBAC seed complete:", summary);
  } catch (err) {
    logger.error({ err }, "Failed to seed RBAC data");
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

if (require.main === module) {
  main();
}

module.exports = { seedRbac, ROLE_SEEDS, PERMISSION_SEEDS };
