const { z } = require("zod");

const contractorSchema = z.object({
  contractorCode: z
    .string()
    .regex(
      /^[A-Za-z0-9-]{2,20}$/,
      "Contractor Code must be 2-20 alphanumeric/hyphen characters"
    ),
  status: z.enum(["Active", "Inactive"], {
    error: "Status must be Active or Inactive"
  }),
  contractorName: z
    .string()
    .regex(
      /^[A-Za-z0-9&.,'()\s-]{2,120}$/,
      "Contractor Name must be 2-120 valid characters"
    ),
  contactPerson: z
    .string()
    .regex(
      /^[A-Za-z.\s'-]{2,100}$/,
      "Contact Person must be 2-100 alphabetic characters"
    ),
  mobile: z
    .string()
    .regex(
      /^[6-9]\d{9}$/,
      "Mobile Number must be a valid 10-digit Indian mobile number"
    ),
  email: z
    .string()
    .max(160, "Please enter a valid Email Address (max 160 characters)")
    .regex(
      /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
      "Please enter a valid Email Address (max 160 characters)"
    ),
  gstNo: z
    .string()
    .regex(
      /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
      "GST Number must match valid 15-character GSTIN format"
    ),
  address: z
    .string()
    .min(5, "Address must be 5-250 characters")
    .max(250, "Address must be 5-250 characters")
});

function normalizeContractorPayload(payload = {}) {
  return {
    contractorCode: String(payload.contractorCode || "")
      .trim()
      .toUpperCase(),
    contractorName: String(payload.contractorName || "").trim(),
    contactPerson: String(payload.contactPerson || "").trim(),
    mobile: String(payload.mobile || "").trim(),
    email: String(payload.email || "")
      .trim()
      .toLowerCase(),
    gstNo: String(payload.gstNo || "")
      .trim()
      .toUpperCase(),
    address: String(payload.address || "").trim(),
    status: payload.status === "Inactive" ? "Inactive" : "Active"
  };
}

function validateContractorData(data) {
  const result = contractorSchema.safeParse(data);
  if (result.success) return null;
  return result.error.issues[0]?.message || "Invalid contractor payload";
}

module.exports = {
  contractorSchema,
  normalizeContractorPayload,
  validateContractorData
};
