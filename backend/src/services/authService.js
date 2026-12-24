const bcrypt = require("bcryptjs");
const { getPool, withTransaction } = require("../config/db");
const { env } = require("../config/env");
const EmployeeModel = require("../models/EmployeeModel");
const UserModel = require("../models/UserModel");
const { AppError } = require("../utils/AppError");

const BCRYPT_SALT_ROUNDS = 12;

function getSeedUsersFromEnv() {
  const seedConfigs = [
    {
      name: "HR Admin",
      email: "admin@shayonaglass.com",
      password: process.env.DEFAULT_ADMIN_PASSWORD,
      role: "admin",
      department: "Management",
      employeeId: "SHY-001"
    },
    {
      name: "Priya Sharma",
      email: "hr@shayonaglass.com",
      password: process.env.DEFAULT_HR_PASSWORD,
      role: "hr",
      department: "Human Resources",
      employeeId: "SHY-002"
    }
  ];

  return seedConfigs.filter((item) => Boolean(item.password));
}

function toPublicUser(user) {
  if (!user) return null;
  return {
    id: String(user.id),
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
    employeeId: user.employeeId ?? null,
    isActive: user.isActive !== false,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt ?? null
  };
}

function mapLinkedEmployee(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    employeeCode: row.employee_code || "",
    name: row.name || "",
    fatherName: row.father_name || "",
    email: row.email || "",
    mobile: row.mobile || "",
    dateOfBirth: row.date_of_birth || "",
    sex: row.sex || "",
    qualification: row.qualification || "",
    localAddress: row.local_address || "",
    permanentAddress: row.permanent_address || "",
    city: row.city || "",
    pin: row.pin || "",
    state: row.state || "",
    companyName: row.company_name || "",
    departmentName: row.department_name || "",
    designationName: row.designation_name || "",
    categoryName: row.category_name || "",
    contractorName: row.contractor_name || "",
    swipeCardNo: row.swipe_card_no || "",
    joiningDate: row.joining_date || "",
    status: row.status || "Active",
    shiftType: row.shift_type || "",
    shift1: row.shift1 || "",
    weeklyOff1: row.weekly_off1 || "",
    weeklyOff2: row.weekly_off2 || "",
    otAllowed: row.ot_allowed || "N",
    photo: row.photo || ""
  };
}

async function findLinkedEmployee(user, executor = null) {
  if (!user) return null;
  const db = executor || getPool();
  const email = String(user.email || "")
    .trim()
    .toLowerCase();
  const empRef = String(user.employeeId || "").trim();
  const clauses = [];
  const params = [];

  if (email) {
    clauses.push("LOWER(email) = ?");
    params.push(email);
  }
  if (empRef) {
    clauses.push("employee_code = ? OR user_id = ?");
    params.push(empRef, empRef);
  }
  if (clauses.length === 0) return null;

  const [rows] = await db.query(
    `SELECT id, employee_code, name, father_name, email, mobile, date_of_birth,
            sex, qualification, local_address, permanent_address, city, pin, state,
            company_name, department_name, designation_name, category_name,
            contractor_name, swipe_card_no, joining_date, status, shift_type,
            shift1, weekly_off1, weekly_off2, ot_allowed, photo
     FROM employees
     WHERE ${clauses.join(" OR ")}
     ORDER BY CASE WHEN LOWER(email) = ? THEN 0 ELSE 1 END, id ASC
     LIMIT 1`,
    [...params, email]
  );
  return mapLinkedEmployee(rows[0] || null);
}

async function getProfile(userId) {
  const user = await UserModel.findById(userId);
  if (!user || !user.isActive) {
    throw new AppError("Account not found or inactive", 404);
  }
  const employee = await findLinkedEmployee(user);
  return {
    user: toPublicUser(user),
    employee
  };
}

async function updateProfile(userId, payload) {
  const user = await UserModel.findById(userId);
  if (!user || !user.isActive) {
    throw new AppError("Account not found or inactive", 404);
  }

  return withTransaction(async (conn) => {
    const userUpdates = {
      name: payload.name
    };
    if (payload.department !== undefined) {
      userUpdates.department = payload.department || user.department;
    }

    const updatedUser =
      (await UserModel.update(user.id, userUpdates, conn)) || user;

    const linkedEmployee = await findLinkedEmployee(updatedUser, conn);
    if (linkedEmployee) {
      const empUpdates = {};
      if (payload.department) {
        const [deptRows] = await conn.query(
          "SELECT id, department_name FROM departments WHERE LOWER(department_name) = LOWER(?) LIMIT 1",
          [payload.department]
        );
        if (deptRows[0]) {
          empUpdates.departmentId = String(deptRows[0].id);
          empUpdates.departmentName = deptRows[0].department_name;
        } else {
          empUpdates.departmentName = payload.department;
        }
      }
      if (payload.mobile !== undefined) empUpdates.mobile = payload.mobile;
      if (payload.city !== undefined) empUpdates.city = payload.city;
      if (payload.state !== undefined) empUpdates.state = payload.state;
      if (payload.pin !== undefined) empUpdates.pin = payload.pin;
      if (payload.localAddress !== undefined) {
        empUpdates.localAddress = payload.localAddress;
      }
      if (Object.keys(empUpdates).length > 0) {
        await EmployeeModel.update(linkedEmployee.id, empUpdates, conn);
      }
    }

    const refreshedEmployee = await findLinkedEmployee(updatedUser, conn);
    return {
      user: toPublicUser(updatedUser),
      employee: refreshedEmployee
    };
  });
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await UserModel.findById(userId);
  if (!user || !user.isActive) {
    throw new AppError("Account not found or inactive", 404);
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError("Current password is incorrect", 400);
  }
  if (currentPassword === newPassword) {
    throw new AppError(
      "New password must be different from your current password",
      400
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
  const nextTokenVersion = Number(user.tokenVersion || 0) + 1;
  const updatedUser = await UserModel.update(user.id, {
    passwordHash,
    tokenVersion: nextTokenVersion
  });
  return {
    ...toPublicUser(updatedUser || user),
    tokenVersion: nextTokenVersion
  };
}

async function ensureDepartmentForSeed(departmentName) {
  const cleanName = String(departmentName || "").trim();
  if (!cleanName) return;

  const pool = getPool();
  const [existing] = await pool.query(
    "SELECT id FROM departments WHERE LOWER(department_name) = LOWER(?) LIMIT 1",
    [cleanName]
  );
  if (existing.length > 0) return;

  const [[maxRow]] = await pool.query(
    `SELECT COALESCE(MAX(CAST(SUBSTRING(department_code, 5) AS UNSIGNED)), 0) AS max_num
     FROM departments
     WHERE department_code REGEXP '^DEP-[0-9]+$'`
  );
  const nextNum = Number(maxRow?.max_num || 0) + 1;
  const code = `DEP-${String(nextNum).padStart(3, "0")}`;

  await pool.query(
    `INSERT IGNORE INTO departments (department_code, department_name, status)
     VALUES (?, ?, 'Active')`,
    [code, cleanName]
  );
}

async function seedDefaultUsers(customSeeds = null) {
  // Never run default user seeding in production regardless of env flags
  if (env.isProd) return 0;

  const isExplicitTestSeed = env.isTest && Array.isArray(customSeeds);
  if (!env.seedDefaultUsers && !isExplicitTestSeed) {
    return 0;
  }

  const usersToSeed = isExplicitTestSeed ? customSeeds : getSeedUsersFromEnv();
  let createdCount = 0;

  for (const seed of usersToSeed) {
    if (!seed?.email || !seed?.password) continue;

    if (!isExplicitTestSeed && seed.department) {
      await ensureDepartmentForSeed(seed.department);
    }

    const exists = await UserModel.exists({ email: seed.email });
    if (exists) continue;

    const passwordHash = await bcrypt.hash(seed.password, BCRYPT_SALT_ROUNDS);
    await UserModel.create({
      name: seed.name,
      email: seed.email,
      role: seed.role,
      department: seed.department,
      employeeId: seed.employeeId,
      isActive: seed.isActive !== false,
      passwordHash
    });
    createdCount += 1;
  }

  return createdCount;
}

async function authenticateCredentials(email, password) {
  const normalizedEmail = String(email || "")
    .trim()
    .toLowerCase();
  const user = await UserModel.findByField("email", normalizedEmail);
  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError("Invalid email or password", 401);
  }

  if (!user.isActive) {
    throw new AppError("Your account has been deactivated. Contact HR.", 403);
  }

  const updatedUser =
    (await UserModel.update(user.id, { lastLoginAt: new Date() })) || user;
  return toPublicUser(updatedUser);
}

module.exports = {
  toPublicUser,
  findLinkedEmployee,
  seedDefaultUsers,
  authenticateCredentials,
  getProfile,
  updateProfile,
  changePassword
};
