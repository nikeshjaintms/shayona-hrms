const { z } = require("zod");

const departmentSchema = z.object({
  departmentCode: z
    .string()
    .regex(
      /^[A-Za-z0-9-]{2,20}$/,
      "Department Code must be 2-20 alphanumeric/hyphen characters"
    ),
  departmentName: z
    .string()
    .regex(
      /^[A-Za-z0-9&.,'()\s-]{2,120}$/,
      "Department Name must be 2-120 valid characters"
    ),
  status: z.enum(["Active", "Inactive"])
});

function normalizeDepartmentPayload(payload = {}) {
  const departmentCode = payload.departmentCode ?? payload.DepartmentCode;
  const departmentName = payload.departmentName ?? payload.DepartmentName;

  return {
    departmentCode: String(departmentCode || "")
      .trim()
      .toUpperCase(),
    departmentName: String(departmentName || "").trim(),
    status: payload.status === "Inactive" ? "Inactive" : "Active",
    contactPerson: String(payload.contactPerson || "").trim(),
    mobile: String(payload.mobile || "").trim(),
    email: String(payload.email || "")
      .trim()
      .toLowerCase(),
    gstNo: String(payload.gstNo || "")
      .trim()
      .toUpperCase(),
    address: String(payload.address || "").trim()
  };
}

function validateDepartmentData(data) {
  const result = departmentSchema.safeParse(data);
  if (result.success) return null;
  return result.error.issues[0]?.message || "Invalid department payload";
}

module.exports = {
  departmentSchema,
  normalizeDepartmentPayload,
  validateDepartmentData
};
