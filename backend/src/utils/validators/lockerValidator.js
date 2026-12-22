const { z } = require("zod");

const passwordField = z
  .string()
  .min(8, "Document password must be at least 8 characters")
  .max(128, "Document password must be 128 characters or fewer");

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
  password: passwordField,
  passwordHint: z
    .string()
    .trim()
    .max(120, "Password hint must be 120 characters or fewer")
    .optional()
    .default("")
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

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required").max(128),
  newPassword: passwordField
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
  uploadDocumentSchema,
  updateDocumentSchema,
  unlockDocumentSchema,
  changePasswordSchema,
  parseOrError
};
