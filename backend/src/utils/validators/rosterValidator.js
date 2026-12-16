const { z } = require("zod");
const { AppError } = require("../AppError");

const VALID_SHIFT_KEYS = [
  "morning",
  "general",
  "afternoon",
  "night",
  "fixed",
  "half",
  "off"
];

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function expandDateRange(startDate, endDate) {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (end < start) {
    throw new AppError("End date cannot be before start date", 400);
  }

  const diffDays = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
  if (diffDays > 62) {
    throw new AppError("Date range cannot exceed 62 days at once", 400);
  }

  const dates = [];
  for (let i = 0; i < diffDays; i += 1) {
    const dt = new Date(start.getTime() + i * 86400000);
    dates.push(dt.toISOString().slice(0, 10));
  }
  return dates;
}

const rosterPayloadSchema = z
  .object({
    employeeId: z
      .string()
      .regex(/^\d+$/, "Valid Employee is required")
      .refine((v) => Number(v) > 0, "Valid Employee is required"),
    shiftKey: z.enum(VALID_SHIFT_KEYS, {
      error: "Valid shift assignment is required"
    }),
    shiftType: z.enum(["F", "R", "G"]),
    shift1: z.string().max(80, "Shift name cannot exceed 80 characters"),
    note: z.string().max(250, "Note cannot exceed 250 characters"),
    startDate: z
      .string()
      .refine(isValidIsoDate, "Valid date (YYYY-MM-DD) is required"),
    endDate: z
      .string()
      .refine(isValidIsoDate, "Valid date (YYYY-MM-DD) is required")
  })
  .superRefine((data, ctx) => {
    const start = new Date(`${data.startDate}T00:00:00Z`);
    const end = new Date(`${data.endDate}T00:00:00Z`);
    if (end < start) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date cannot be before start date"
      });
      return;
    }

    const diffDays = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
    if (diffDays > 62) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Date range cannot exceed 62 days at once"
      });
    }
  });

function validateAndExpandRosterPayload(payload = {}) {
  const singleDate = String(payload.date || "").trim();
  const normalized = {
    employeeId: String(payload.employeeId || "").trim(),
    shiftKey: String(payload.shiftKey || "").trim(),
    shiftType: ["F", "R", "G"].includes(payload.shiftType)
      ? payload.shiftType
      : "F",
    shift1: String(payload.shift1 || "NA").trim(),
    note: String(payload.note || "").trim(),
    startDate: String(payload.startDate || singleDate).trim(),
    endDate: String(payload.endDate || payload.startDate || singleDate).trim()
  };

  const result = rosterPayloadSchema.safeParse(normalized);
  if (!result.success) {
    throw new AppError(
      result.error.issues[0]?.message || "Invalid shift roster payload",
      400
    );
  }

  return {
    employeeId: Number(result.data.employeeId),
    shiftKey: result.data.shiftKey,
    shiftType: result.data.shiftType,
    shift1: result.data.shift1,
    note: result.data.note,
    targetDates: expandDateRange(result.data.startDate, result.data.endDate)
  };
}

module.exports = {
  rosterPayloadSchema,
  validateAndExpandRosterPayload
};
