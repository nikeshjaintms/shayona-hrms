const { z } = require("zod");
const { AppError } = require("../utils/AppError");
const {
  normalizeContractorPayload,
  validateContractorData
} = require("../utils/validators/contractorValidator");
const {
  normalizeDepartmentPayload,
  validateDepartmentData
} = require("../utils/validators/departmentValidator");

const {
  normalizeDesignationPayload,
  validateDesignationData
} = require("../utils/validators/designationValidator");
const {
  normalizeEmployeePayload,
  validateEmployeeData
} = require("../utils/validators/employeeValidator");
const {
  validateAndExpandRosterPayload
} = require("../utils/validators/rosterValidator");
const {
  validateSalaryPayload
} = require("../utils/validators/salaryValidator");

const loginBodySchema = z.object({
  email: z
    .string({ error: "Email and password are required" })
    .transform((v) => v.trim().toLowerCase())
    .refine(
      (v) => v.length > 0 && v.length <= 160,
      "Valid email and password are required"
    ),
  password: z
    .string({ error: "Email and password are required" })
    .min(1, "Valid email and password are required")
});

const positiveIntSchema = z
  .string()
  .trim()
  .regex(/^\d+$/)
  .refine((v) => Number(v) > 0);

function validatePositiveIntParam(paramName = "id") {
  return (req, _res, next) => {
    const parsed = positiveIntSchema.safeParse(
      String(req.params?.[paramName] ?? "")
    );
    if (!parsed.success) {
      throw new AppError(`Invalid ${paramName}`, 400);
    }
    next();
  };
}

function validateLoginPayload(req, _res, next) {
  const result = loginBodySchema.safeParse(req.body || {});
  if (!result.success) {
    throw new AppError(
      result.error.issues[0]?.message ||
        "Valid email and password are required",
      400
    );
  }
  req.body.email = result.data.email;
  req.body.password = result.data.password;
  next();
}

function parseUniquePositiveIds(rawIds, emptyMessage) {
  const schema = z
    .array(z.coerce.number().int().positive(), { error: emptyMessage })
    .min(1, emptyMessage);

  if (!Array.isArray(rawIds) || rawIds.length === 0) {
    throw new AppError(emptyMessage, 400);
  }

  const result = schema.safeParse(rawIds);
  if (!result.success) {
    throw new AppError("All IDs must be valid positive integers", 400);
  }
  return [...new Set(result.data)];
}

function validateContractorBody(req, _res, next) {
  const data = normalizeContractorPayload(req.body);
  const errMsg = validateContractorData(data);
  if (errMsg) throw new AppError(errMsg, 400);
  req.validatedContractor = data;
  next();
}

function validateDepartmentBody(req, _res, next) {
  const data = normalizeDepartmentPayload(req.body);
  const errMsg = validateDepartmentData(data);
  if (errMsg) throw new AppError(errMsg, 400);
  req.validatedDepartment = data;
  next();
}

function validateDesignationBody(req, _res, next) {
  const data = normalizeDesignationPayload(req.body);
  const errMsg = validateDesignationData(data);
  if (errMsg) throw new AppError(errMsg, 400);
  req.validatedDesignation = data;
  next();
}

function validateSalaryBody(req, _res, next) {
  const { error, data } = validateSalaryPayload(req.body);
  if (error) throw new AppError(error, 400);
  req.validatedSalary = data;
  next();
}

function validateAssignEmployeesBody(req, _res, next) {
  req.body.employeeIds = parseUniquePositiveIds(
    req.body?.employeeIds,
    "Select at least one employee to assign"
  );
  next();
}

function validateEmployeeBody(req, _res, next) {
  const data = normalizeEmployeePayload(req.body);
  const errMsg = validateEmployeeData(data);
  if (errMsg) throw new AppError(errMsg, 400);
  req.validatedEmployee = data;
  next();
}

function validateBulkDeleteBody(req, _res, next) {
  req.body.ids = parseUniquePositiveIds(
    req.body?.ids,
    "Select at least one employee to delete"
  );
  next();
}

const profileUpdateSchema = z.object({
  name: z
    .string({ error: "Full name is required" })
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Full name cannot exceed 120 characters"),
  department: z
    .string()
    .trim()
    .max(120, "Department cannot exceed 120 characters")
    .optional(),
  mobile: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^[0-9+\-\s()]{7,20}$/.test(v),
      "Enter a valid mobile number"
    )
    .optional(),
  city: z
    .string()
    .trim()
    .max(100, "City cannot exceed 100 characters")
    .optional(),
  state: z
    .string()
    .trim()
    .max(100, "State cannot exceed 100 characters")
    .optional(),
  pin: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^\d{4,10}$/.test(v),
      "PIN code must be 4 to 10 digits"
    )
    .optional(),
  localAddress: z
    .string()
    .trim()
    .max(250, "Local address cannot exceed 250 characters")
    .optional()
});

const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ error: "Current password is required" })
      .min(1, "Current password is required"),
    newPassword: z
      .string({ error: "New password is required" })
      .min(8, "New password must be at least 8 characters")
      .max(128, "New password cannot exceed 128 characters"),
    confirmPassword: z.string().optional()
  })
  .refine(
    (data) =>
      data.confirmPassword === undefined ||
      data.newPassword === data.confirmPassword,
    {
      message: "Confirm password must match new password",
      path: ["confirmPassword"]
    }
  );

function validateProfileUpdatePayload(req, _res, next) {
  const result = profileUpdateSchema.safeParse(req.body || {});
  if (!result.success) {
    throw new AppError(
      result.error.issues[0]?.message || "Invalid profile details",
      400
    );
  }
  req.validatedProfile = result.data;
  next();
}

function validateChangePasswordPayload(req, _res, next) {
  const result = changePasswordSchema.safeParse(req.body || {});
  if (!result.success) {
    throw new AppError(
      result.error.issues[0]?.message || "Invalid password details",
      400
    );
  }
  req.validatedPasswordChange = {
    currentPassword: result.data.currentPassword,
    newPassword: result.data.newPassword
  };
  next();
}

function validateRosterBody(req, _res, next) {
  req.validatedRoster = validateAndExpandRosterPayload(req.body);
  next();
}

module.exports = {
  validatePositiveIntParam,
  validateLoginPayload,
  validateContractorBody,
  validateDepartmentBody,
  validateDesignationBody,
  validateSalaryBody,
  validateAssignEmployeesBody,
  validateEmployeeBody,
  validateBulkDeleteBody,
  validateRosterBody,
  validateProfileUpdatePayload,
  validateChangePasswordPayload
};
