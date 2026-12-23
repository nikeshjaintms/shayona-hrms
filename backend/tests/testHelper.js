const request = require("supertest");
const { app } = require("../src/app");
const { closePool, connectDatabase, getPool } = require("../src/config/db");
const { runMigrations } = require("../src/config/migrator");
const {
  resetRateLimiters,
  shutdownRateLimiters
} = require("../src/middlewares/rateLimitMiddleware");
const authService = require("../src/services/authService");
const { seedRbac } = require("../src/scripts/seedRbac");

const TEST_USERS = {
  admin: {
    name: "HR Admin",
    email: "admin@shayonaglass.com",
    password: "Admin@123",
    role: "admin",
    department: "Management",
    employeeId: "SHY-001"
  },
  hr: {
    name: "Priya Sharma",
    email: "hr@shayonaglass.com",
    password: "Hr@123",
    role: "hr",
    department: "Human Resources",
    employeeId: "SHY-002"
  },
  employee: {
    name: "Aarav Mehta",
    email: "employee@shayonaglass.com",
    password: "Employee@123",
    role: "employee",
    department: "Glass Production",
    employeeId: "SHY-104"
  }
};

async function initTestDb() {
  await connectDatabase();
  await runMigrations();
  await authService.seedDefaultUsers(Object.values(TEST_USERS));
  resetRateLimiters();
}

async function clearDomainTables() {
  const pool = getPool();
  await pool.query("DELETE FROM attendance_punches");
  await pool.query("DELETE FROM shift_rosters");
  await pool.query("DELETE FROM employees");
  await pool.query("DELETE FROM contractors");
  await pool.query("DELETE FROM departments");
  await pool.query("DELETE FROM designations");
}

async function clearRbacTables() {
  const pool = getPool();
  await pool.query("DELETE FROM user_roles");
  await pool.query("DELETE FROM role_permissions");
  await pool.query("DELETE FROM permissions");
  await pool.query("DELETE FROM roles");
}

async function seedStandardTestRbac() {
  await clearRbacTables();
  await seedRbac();
}

async function grantUserPermissions(
  roleKey = "admin",
  permissions = [],
  roleName = `test_${roleKey}_${Date.now()}`
) {
  const pool = getPool();
  const email = TEST_USERS[roleKey]?.email || roleKey;
  const [[user]] = await pool.query(
    "SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1",
    [email]
  );
  if (!user) {
    throw new Error(`Test user not found for ${email}`);
  }

  const [roleResult] = await pool.query(
    "INSERT INTO roles (name, display_name, is_active) VALUES (?, ?, 1)",
    [roleName, roleName]
  );
  const roleId = roleResult.insertId;

  await pool.query("INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)", [
    user.id,
    roleId
  ]);

  for (const perm of permissions) {
    const [permResult] = await pool.query(
      "INSERT INTO permissions (action, subject, conditions, fields, inverted) VALUES (?, ?, ?, ?, ?)",
      [
        perm.action,
        perm.subject,
        perm.conditions ? JSON.stringify(perm.conditions) : null,
        perm.fields ? JSON.stringify(perm.fields) : null,
        perm.inverted ? 1 : 0
      ]
    );
    await pool.query(
      "INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)",
      [roleId, permResult.insertId]
    );
  }

  return roleId;
}

async function closeTestDb() {
  shutdownRateLimiters();
  await closePool();
}

async function createAuthedAgent(role = "admin") {
  const creds = TEST_USERS[role] || TEST_USERS.admin;
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/login")
    .send({ email: creds.email, password: creds.password });
  if (res.status !== 200) {
    throw new Error(
      `Failed test login (${role}): ${res.status} ${JSON.stringify(res.body)}`
    );
  }
  return agent;
}

function buildValidContractor(overrides = {}) {
  return {
    contractorCode: "CON-101",
    status: "Active",
    contractorName: "Apex Glass Manpower Pvt Ltd",
    contactPerson: "Rameshbhai Patel",
    mobile: "9876543210",
    email: "apex@example.com",
    gstNo: "24AABCS1429B1Z5",
    address: "Plot 12, GIDC Pandesara, Surat",
    ...overrides
  };
}

function buildValidEmployee(overrides = {}) {
  return {
    employeeCode: "E001",
    codeAlias: "EMP1",
    name: "Kiranbhai Patel",
    fatherName: "Manubhai Patel",
    dateOfBirthEnabled: true,
    dateOfBirth: "1995-05-15",
    sex: "M",
    email: "kiran@shayonaglass.com",
    qualification: "B.Com",
    permanentAddress: "12 Ring Road, Surat",
    localAddress: "12 Ring Road, Surat",
    state: "Gujarat",
    city: "Surat",
    pin: "395006",
    mobile: "9898012345",
    experienceHistory: "5 Years",
    aadhaarNo: "123456789012",
    panNo: "ABCDE1234F",
    companyId: "01 - Shayona Glass Decor Pvt Ltd",
    departmentId: "01 - STAFF",
    designationId: "01 - STAFF",
    categoryId: "02 - PERMANENT",
    otAllowed: "Y",
    swipeCardNo: "11620991",
    joiningDateEnabled: true,
    joiningDate: "2023-01-10",
    resignDateEnabled: false,
    resignDate: "",
    entryRequired: "2",
    status: "Active",
    userId: "00000101",
    shiftType: "F",
    shift1: "NA",
    weeklyOff1: "SUN",
    weeklyOff2: "SUN",
    saturdayOff: [2],
    saturdayHalfDay: [],
    showOvertime: true,
    ...overrides
  };
}

module.exports = {
  app,
  request,
  TEST_USERS,
  initTestDb,
  clearDomainTables,
  clearRbacTables,
  seedStandardTestRbac,
  grantUserPermissions,
  closeTestDb,
  createAuthedAgent,
  buildValidContractor,
  buildValidEmployee
};
