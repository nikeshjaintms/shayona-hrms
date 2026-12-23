const { z } = require("zod");

const MIN_LOCKER_PASSWORD_LENGTH = 12;

const strongPasswordField = z
  .string()
  .min(1, "Document password is required")
  .min(
    MIN_LOCKER_PASSWORD_LENGTH,
    `Password must be at least ${MIN_LOCKER_PASSWORD_LENGTH} characters`
  )
  .max(128, "Document password must be 128 characters or fewer")
  .regex(/^\S+$/, "Password must not contain spaces")
  .regex(/[A-Z]/, "Password must include at least 1 uppercase letter (A-Z)")
  .regex(/[a-z]/, "Password must include at least 1 lowercase letter (a-z)")
  .regex(/\d/, "Password must include at least 1 number (0-9)")
  .regex(
    /[^A-Za-z0-9\s]/,
    "Password must include at least 1 special character (!@#$%^&* etc.)"
  )
  .refine(
    (val) => !/(.)\1{3,}/i.test(val),
    "Password must not contain 4 or more repeated characters in a row"
  );

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address")
  .max(160, "Email cannot exceed 160 characters");

const otpField = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{6}$/, "Enter a valid 6-character alphanumeric OTP");

const sendUploadOtpSchema = z.object({
  email: emailField
});

const verifyUploadOtpSchema = z.object({
  email: emailField,
  otp: otpField
});

const uploadDocumentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Title must be 2-180 characters")
    .max(180, "Title must be 2-180 characters"),
  employeeId: z
    .string()
    .trim()
    .regex(/^\d+$/, "Invalid employee ID")
    .optional()
    .or(z.literal("")),
  password: strongPasswordField,
  passwordHint: z
    .string()
    .trim()
    .max(120, "Password hint must be 120 characters or fewer")
    .optional()
    .default(""),
  ownerEmail: emailField.optional().or(z.literal("")),
  emailVerificationToken: z.string().trim().optional().or(z.literal(""))
});

const updateDocumentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Title must be 2-180 characters")
    .max(180, "Title must be 2-180 characters"),
  passwordHint: z
    .string()
    .trim()
    .max(120, "Password hint must be 120 characters or fewer")
    .optional()
    .default("")
});

const unlockDocumentSchema = z.object({
  password: z.string().min(1, "Document password is required").max(128)
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required").max(128),
    newPassword: strongPasswordField,
    otp: otpField.optional().or(z.literal(""))
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ["newPassword"],
    message: "New password must be different from your current password"
  });

function parseOrError(schema, data) {
  const result = schema.safeParse(data);
  if (result.success) return { data: result.data, error: null };
  return {
    data: null,
    error: result.error.issues[0]?.message || "Invalid request payload"
  };
}

module.exports = {
  MIN_LOCKER_PASSWORD_LENGTH,
  strongPasswordField,
  sendUploadOtpSchema,
  verifyUploadOtpSchema,
  uploadDocumentSchema,
  updateDocumentSchema,
  unlockDocumentSchema,
  changePasswordSchema,
  parseOrError
};
