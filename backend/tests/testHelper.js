const request = require("supertest");
const { app } = require("../src/app");
const { closePool, connectDatabase, getPool } = require("../src/config/db");
const { runMigrations } = require("../src/config/migrator");
const {
  resetRateLimiters,
  shutdownRateLimiters
} = require("../src/middlewares/rateLimitMiddleware");
const authService = require("../src/services/authService");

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
  closeTestDb,
  createAuthedAgent,
  buildValidContractor,
  buildValidEmployee
};
