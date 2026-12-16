const { z } = require("zod");

const designationSchema = z.object({
  designationCode: z
    .string()
    .regex(
      /^[A-Za-z0-9-]{2,20}$/,
      "Designation Code must be 2-20 alphanumeric/hyphen characters"
    ),
  designationName: z
    .string()
    .regex(
      /^[A-Za-z0-9&.,'()\s-]{2,120}$/,
      "Designation Name must be 2-120 valid characters"
    ),
  status: z.enum(["Active", "Inactive"])
});

function normalizeDesignationPayload(payload = {}) {
  const designationCode = payload.designationCode ?? payload.DesignationCode;
  const designationName = payload.designationName ?? payload.DesignationName;

  return {
    designationCode: String(designationCode || "")
      .trim()
      .toUpperCase(),
    designationName: String(designationName || "").trim(),
    status: payload.status === "Inactive" ? "Inactive" : "Active"
  };
}

function validateDesignationData(data) {
  const result = designationSchema.safeParse(data);
  if (result.success) return null;
  return result.error.issues[0]?.message || "Invalid designation payload";
}

module.exports = {
  designationSchema,
  normalizeDesignationPayload,
  validateDesignationData
};
