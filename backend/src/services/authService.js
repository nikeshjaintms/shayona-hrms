const bcrypt = require("bcryptjs");
const { env } = require("../config/env");
const UserModel = require("../models/UserModel");
const { AppError } = require("../utils/AppError");

const BCRYPT_SALT_ROUNDS = 10;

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
    },
    {
      name: "Aarav Mehta",
      email: "employee@shayonaglass.com",
      password: process.env.DEFAULT_EMPLOYEE_PASSWORD,
      role: "employee",
      department: "Glass Production",
      employeeId: "SHY-104"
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
    lastLoginAt: user.lastLoginAt ?? null
  };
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
  seedDefaultUsers,
  authenticateCredentials
};
