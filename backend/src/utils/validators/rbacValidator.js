const { z } = require("zod");
const { AppError } = require("../AppError");

const roleNameRegex = /^[a-z0-9][a-z0-9_-]*$/;

const roleSchema = z.object({
  name: z
    .string({ error: "Role name is required" })
    .trim()
    .toLowerCase()
    .min(2, "Role name must be at least 2 characters")
    .max(60, "Role name cannot exceed 60 characters")
    .regex(
      roleNameRegex,
      "Role name must contain only lowercase letters, numbers, hyphens, or underscores"
    ),
  displayName: z
    .string()
    .trim()
    .max(120, "Display name cannot exceed 120 characters")
    .optional()
    .default(""),
  description: z
    .string()
    .trim()
    .max(255, "Description cannot exceed 255 characters")
    .optional()
    .default(""),
  isActive: z.boolean().optional().default(true)
});

const roleUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .toLowerCase()
      .min(2, "Role name must be at least 2 characters")
      .max(60, "Role name cannot exceed 60 characters")
      .regex(
        roleNameRegex,
        "Role name must contain only lowercase letters, numbers, hyphens, or underscores"
      )
      .optional(),
    displayName: z
      .string()
      .trim()
      .max(120, "Display name cannot exceed 120 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .max(255, "Description cannot exceed 255 characters")
      .optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update"
  });

const permissionFieldsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, "Field name cannot be empty")
      .max(80, "Field name cannot exceed 80 characters")
  )
  .nullable()
  .optional()
  .transform((arr) => {
    if (!arr || arr.length === 0) return null;
    return [...new Set(arr)];
  });

const permissionConditionsSchema = z
  .record(z.string(), z.any())
  .nullable()
  .optional()
  .transform((obj) => {
    if (!obj || Object.keys(obj).length === 0) return null;
    return obj;
  });

const permissionSchema = z.object({
  action: z
    .string({ error: "Permission action is required" })
    .trim()
    .min(1, "Permission action is required")
    .max(50, "Permission action cannot exceed 50 characters"),
  subject: z
    .string({ error: "Permission subject is required" })
    .trim()
    .min(1, "Permission subject is required")
    .max(80, "Permission subject cannot exceed 80 characters"),
  description: z
    .string()
    .trim()
    .max(255, "Description cannot exceed 255 characters")
    .optional()
    .default(""),
  conditions: permissionConditionsSchema,
  fields: permissionFieldsSchema,
  inverted: z.boolean().optional().default(false)
});

const permissionUpdateSchema = z
  .object({
    action: z
      .string()
      .trim()
      .min(1, "Permission action cannot be empty")
      .max(50, "Permission action cannot exceed 50 characters")
      .optional(),
    subject: z
      .string()
      .trim()
      .min(1, "Permission subject cannot be empty")
      .max(80, "Permission subject cannot exceed 80 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .max(255, "Description cannot exceed 255 characters")
      .optional(),
    conditions: permissionConditionsSchema,
    fields: permissionFieldsSchema,
    inverted: z.boolean().optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update"
  });

function parseIdList(rawIds, label) {
  const schema = z
    .array(z.coerce.number().int().positive(), {
      error: `Select at least one ${label}`
    })
    .min(1, `Select at least one ${label}`);

  if (!Array.isArray(rawIds) || rawIds.length === 0) {
    throw new AppError(`Select at least one ${label}`, 400);
  }
  const result = schema.safeParse(rawIds);
  if (!result.success) {
    throw new AppError(`All ${label} IDs must be valid positive integers`, 400);
  }
  return [...new Set(result.data)];
}

function validateRoleCreate(req, _res, next) {
  const result = roleSchema.safeParse(req.body || {});
  if (!result.success) {
    throw new AppError(
      result.error.issues[0]?.message || "Invalid role details",
      400
    );
  }
  req.validatedRole = result.data;
  next();
}

function validateRoleUpdate(req, _res, next) {
  const result = roleUpdateSchema.safeParse(req.body || {});
  if (!result.success) {
    throw new AppError(
      result.error.issues[0]?.message || "Invalid role update details",
      400
    );
  }
  req.validatedRole = result.data;
  next();
}

function validatePermissionCreate(req, _res, next) {
  const result = permissionSchema.safeParse(req.body || {});
  if (!result.success) {
    throw new AppError(
      result.error.issues[0]?.message || "Invalid permission details",
      400
    );
  }
  req.validatedPermission = result.data;
  next();
}

function validatePermissionUpdate(req, _res, next) {
  const result = permissionUpdateSchema.safeParse(req.body || {});
  if (!result.success) {
    throw new AppError(
      result.error.issues[0]?.message || "Invalid permission update details",
      400
    );
  }
  req.validatedPermission = result.data;
  next();
}

function validateAssignPermissionsBody(req, _res, next) {
  req.validatedPermissionIds = parseIdList(
    req.body?.permissionIds,
    "permission"
  );
  next();
}

function validateSyncPermissionsBody(req, _res, next) {
  const rawIds = req.body?.permissionIds;
  if (!Array.isArray(rawIds)) {
    throw new AppError("permissionIds must be an array", 400);
  }
  if (rawIds.length === 0) {
    req.validatedPermissionIds = [];
    return next();
  }
  req.validatedPermissionIds = parseIdList(rawIds, "permission");
  return next();
}

function validateAssignUsersBody(req, _res, next) {
  req.validatedUserIds = parseIdList(req.body?.userIds, "user");
  next();
}

module.exports = {
  validateRoleCreate,
  validateRoleUpdate,
  validatePermissionCreate,
  validatePermissionUpdate,
  validateAssignPermissionsBody,
  validateSyncPermissionsBody,
  validateAssignUsersBody
};
