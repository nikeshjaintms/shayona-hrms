const { z } = require("zod");
const { AppError } = require("../AppError");

const roleNameRegex = /^[a-z0-9][a-z0-9_-]*$/;

const roleIdsSchema = z
  .array(z.coerce.number().int().positive(), {
    error: "Role IDs must be valid positive integers"
  })
  .transform((ids) => [...new Set(ids)]);

const createUserSchema = z.object({
  name: z
    .string({ error: "Full name is required" })
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Full name cannot exceed 120 characters"),
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .email("Enter a valid email address")
    .max(160, "Email cannot exceed 160 characters"),
  password: z
    .string({ error: "Password is required" })
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password cannot exceed 128 characters"),
  role: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Account type must be at least 2 characters")
    .max(60, "Account type cannot exceed 60 characters")
    .regex(
      roleNameRegex,
      "Account type must contain only lowercase letters, numbers, hyphens, or underscores"
    )
    .optional()
    .default("employee"),
  department: z
    .string()
    .trim()
    .max(120, "Department cannot exceed 120 characters")
    .optional()
    .default("General")
    .transform((v) => v || "General"),
  employeeId: z
    .string()
    .trim()
    .max(40, "Employee ID cannot exceed 40 characters")
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  isActive: z.boolean().optional().default(true),
  roleIds: roleIdsSchema.optional()
});

const updateUserSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(120, "Full name cannot exceed 120 characters")
      .optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Enter a valid email address")
      .max(160, "Email cannot exceed 160 characters")
      .optional(),
    password: z
      .string()
      .max(128, "Password cannot exceed 128 characters")
      .refine(
        (v) => v === "" || v.length >= 8,
        "Password must be at least 8 characters"
      )
      .optional()
      .transform((v) => (v ? v : undefined)),
    role: z
      .string()
      .trim()
      .toLowerCase()
      .min(2, "Account type must be at least 2 characters")
      .max(60, "Account type cannot exceed 60 characters")
      .regex(
        roleNameRegex,
        "Account type must contain only lowercase letters, numbers, hyphens, or underscores"
      )
      .optional(),
    department: z
      .string()
      .trim()
      .max(120, "Department cannot exceed 120 characters")
      .optional()
      .transform((v) => (v === undefined ? undefined : v || "General")),
    employeeId: z
      .string()
      .trim()
      .max(40, "Employee ID cannot exceed 40 characters")
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? undefined : v ? v : null)),
    isActive: z.boolean().optional(),
    roleIds: roleIdsSchema.optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update"
  });

const resetPasswordSchema = z.object({
  newPassword: z
    .string({ error: "New password is required" })
    .min(8, "New password must be at least 8 characters")
    .max(128, "New password cannot exceed 128 characters")
});

const assignRolesSchema = z.object({
  roleIds: roleIdsSchema
});

function validateUserCreate(req, _res, next) {
  const result = createUserSchema.safeParse(req.body || {});
  if (!result.success) {
    throw new AppError(
      result.error.issues[0]?.message || "Invalid user details",
      400
    );
  }
  req.validatedUser = result.data;
  next();
}

function validateUserUpdate(req, _res, next) {
  const result = updateUserSchema.safeParse(req.body || {});
  if (!result.success) {
    throw new AppError(
      result.error.issues[0]?.message || "Invalid user update details",
      400
    );
  }
  req.validatedUser = result.data;
  next();
}

function validateResetPasswordBody(req, _res, next) {
  const result = resetPasswordSchema.safeParse(req.body || {});
  if (!result.success) {
    throw new AppError(
      result.error.issues[0]?.message || "Invalid password",
      400
    );
  }
  req.validatedPasswordReset = result.data;
  next();
}

function validateAssignRolesBody(req, _res, next) {
  const result = assignRolesSchema.safeParse(req.body || {});
  if (!result.success) {
    throw new AppError(
      result.error.issues[0]?.message || "Invalid role IDs",
      400
    );
  }
  req.validatedRoleIds = result.data.roleIds;
  next();
}

module.exports = {
  validateUserCreate,
  validateUserUpdate,
  validateResetPasswordBody,
  validateAssignRolesBody
};
