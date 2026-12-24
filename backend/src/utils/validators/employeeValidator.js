const { z } = require("zod");
const masterData = require("../../config/employeeMasterData.json");

function isContractorCategory(categoryId) {
  return /contract/i.test(String(categoryId || ""));
}

function isDepartmentCategory(categoryId) {
  return /department/i.test(String(categoryId || ""));
}

function isDesignationCategory(categoryId) {
  return /designation/i.test(String(categoryId || ""));
}

function extractLabelFromComposite(value, fallback) {
  const str = String(value || "").trim();
  if (!str) return fallback;
  const parts = str.split(" - ");
  return parts.length > 1 ? parts.slice(1).join(" - ").trim() : str;
}

function normalizeSaturdayArray(arr) {
  let list = arr;
  if (typeof list === "string" && list.trim()) {
    try {
      list = JSON.parse(list);
    } catch {
      list = list.split(",").map((item) => item.trim());
    }
  }
  if (!Array.isArray(list)) return [];
  const valid = list
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 5);
  return [...new Set(valid)].sort((a, b) => a - b);
}

function parseBooleanField(value, defaultValue = false) {
  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const normalized = String(value).trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") {
    return true;
  }
  if (normalized === "false" || normalized === "0" || normalized === "no") {
    return false;
  }
  return defaultValue;
}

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

const employeeSchema = z
  .object({
    employeeCode: z
      .string()
      .regex(
        /^[A-Za-z0-9-]{2,15}$/,
        "Employee / User Code must be 2-15 alphanumeric characters"
      ),
    name: z
      .string()
      .regex(
        /^[A-Za-z.\s'-]{2,100}$/,
        "Full Name must be 2-100 alphabetic characters"
      ),
    codeAlias: z
      .string()
      .refine(
        (v) => !v || /^[A-Za-z0-9_-]{1,20}$/.test(v),
        "Short Tag may only contain letters, numbers, - or _ (max 20)"
      ),
    fatherName: z
      .string()
      .regex(
        /^[A-Za-z.\s'-]{2,100}$/,
        "Father's Name must be 2-100 alphabetic characters"
      ),
    dateOfBirthEnabled: z.boolean(),
    dateOfBirth: z.string(),
    sex: z.enum(["M", "F"]),
    email: z
      .string()
      .max(160, "Valid Email Address (max 160 characters) is required"),
    mobile: z
      .string()
      .regex(
        /^[6-9]\d{9}$/,
        "Mobile Number must be a valid 10-digit Indian mobile number"
      ),
    qualification: z.string(),
    aadhaarNo: z.string(),
    panNo: z.string(),
    permanentAddress: z.string(),
    localAddress: z.string(),
    state: z.string(),
    city: z.string(),
    pin: z.string(),
    experienceHistory: z
      .string()
      .max(300, "Experience / History cannot exceed 300 characters"),
    photo: z
      .string()
      .optional()
      .refine(
        (v) => !v || !v.startsWith("data:"),
        "Base64 image data is not supported. Please upload a JPG, PNG, or WEBP file"
      )
      .refine(
        (v) => !v || (v.startsWith("/uploads/employees/") && v.length <= 255),
        "Photo path must be a valid uploaded employee photo URL"
      ),
    companyId: z.string(),
    companyName: z.string(),
    departmentId: z.string(),
    departmentName: z.string(),
    designationId: z.string(),
    designationName: z.string(),
    categoryId: z.string().min(1),
    categoryName: z.string(),
    contractorId: z.union([z.number().int().positive(), z.string(), z.null()]),
    contractorName: z.string(),
    otAllowed: z.enum(["Y", "N"]),
    swipeCardNo: z.string(),
    joiningDateEnabled: z.boolean(),
    joiningDate: z.string(),
    resignDateEnabled: z.boolean(),
    resignDate: z.string(),
    entryRequired: z.string(),
    status: z.enum(["Active", "Inactive", "Resigned"]),
    userId: z.string(),
    shiftType: z.string(),
    shift1: z.string().max(80, "Primary Shift cannot exceed 80 characters"),
    weeklyOff1: z.string(),
    weeklyOff2: z.string(),
    saturdayOff: z.array(z.number().int().min(1).max(5)),
    saturdayHalfDay: z.array(z.number().int().min(1).max(5)),
    showOvertime: z.boolean()
  })
  .superRefine((data, ctx) => {
    const isContractor = isContractorCategory(data.categoryId);

    const addIssue = (field, message) => {
      ctx.addIssue({ code: "custom", path: [field], message });
    };

    if (!data.companyId) addIssue("companyId", "Company is required");
    if (!data.departmentId) addIssue("departmentId", "Department is required");
    if (!data.designationId)
      addIssue("designationId", "Designation is required");
    if (
      data.entryRequired &&
      !["", "1", "2", "4", "MULTI", "multi"].includes(data.entryRequired)
    ) {
      addIssue(
        "entryRequired",
        "Daily Punches Required must be a valid option"
      );
    }
    if (!data.shiftType) addIssue("shiftType", "Shift Type is required");
    if (!data.shift1) addIssue("shift1", "Primary Shift is required");
    if (!data.weeklyOff1 || data.weeklyOff1 === "NONE") {
      addIssue("weeklyOff1", "Please select 1st Weekly Off day");
    }

    if (data.dateOfBirth) {
      if (!isValidIsoDate(data.dateOfBirth)) {
        addIssue("dateOfBirth", "Valid Date of Birth is required");
      } else {
        const dob = new Date(`${data.dateOfBirth}T00:00:00Z`);
        const age =
          (Date.now() - dob.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
        if (age < 16 || age > 80) {
          addIssue(
            "dateOfBirth",
            "Employee age must be between 16 and 80 years"
          );
        }
      }
    } else if (!isContractor) {
      addIssue("dateOfBirth", "Valid Date of Birth is required");
    }

    if (data.email) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) {
        addIssue(
          "email",
          "Valid Email Address (max 160 characters) is required"
        );
      }
    } else if (!isContractor) {
      addIssue("email", "Valid Email Address (max 160 characters) is required");
    }

    if (data.qualification) {
      if (data.qualification.length < 2 || data.qualification.length > 80) {
        addIssue("qualification", "Qualification must be 2-80 characters");
      }
    } else if (!isContractor) {
      addIssue("qualification", "Qualification must be 2-80 characters");
    }

    if (data.aadhaarNo) {
      if (!/^\d{12}$/.test(data.aadhaarNo)) {
        addIssue("aadhaarNo", "Aadhaar Number must be exactly 12 digits");
      }
    } else if (!isContractor) {
      addIssue("aadhaarNo", "Aadhaar Number must be exactly 12 digits");
    }

    if (data.panNo) {
      if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(data.panNo)) {
        addIssue("panNo", "PAN Number must follow format ABCDE1234F");
      }
    } else if (!isContractor) {
      addIssue("panNo", "PAN Number must follow format ABCDE1234F");
    }

    if (data.permanentAddress) {
      if (
        data.permanentAddress.length < 5 ||
        data.permanentAddress.length > 250
      ) {
        addIssue(
          "permanentAddress",
          "Permanent Address must be 5-250 characters"
        );
      }
    } else if (!isContractor) {
      addIssue(
        "permanentAddress",
        "Permanent Address must be 5-250 characters"
      );
    }

    if (data.localAddress) {
      if (data.localAddress.length < 5 || data.localAddress.length > 250) {
        addIssue("localAddress", "Local Address must be 5-250 characters");
      }
    } else if (!isContractor) {
      addIssue("localAddress", "Local Address must be 5-250 characters");
    }

    if (data.state) {
      if (!masterData.statesAndCities[data.state]) {
        addIssue("state", "Please select a valid State");
      }
    } else if (!isContractor) {
      addIssue("state", "Please select a valid State");
    }

    if (data.city) {
      if (data.city.length > 100) {
        addIssue("city", "Please select a valid City");
      }
    } else if (!isContractor) {
      addIssue("city", "Please select a valid City");
    }

    if (data.pin) {
      if (!/^\d{6}$/.test(data.pin)) {
        addIssue("pin", "PIN Code must be exactly 6 digits");
      }
    } else if (!isContractor) {
      addIssue("pin", "PIN Code must be exactly 6 digits");
    }

    if (data.swipeCardNo) {
      if (!/^[A-Za-z0-9-]{4,20}$/.test(data.swipeCardNo)) {
        addIssue(
          "swipeCardNo",
          "Swipe Card Number must be 4-20 alphanumeric characters"
        );
      }
    } else {
      addIssue(
        "swipeCardNo",
        "Swipe Card Number must be 4-20 alphanumeric characters"
      );
    }

    if (data.joiningDate) {
      if (!isValidIsoDate(data.joiningDate)) {
        addIssue("joiningDate", "Valid Joining Date is required");
      }
    } else {
      addIssue("joiningDate", "Valid Joining Date is required");
    }

    if (
      data.dateOfBirth &&
      isValidIsoDate(data.dateOfBirth) &&
      data.joiningDate &&
      isValidIsoDate(data.joiningDate) &&
      data.joiningDate <= data.dateOfBirth
    ) {
      addIssue("joiningDate", "Joining Date must be after Date of Birth");
    }

    if (data.status === "Resigned" && !data.resignDate) {
      addIssue("resignDate", "Resign Date is required when status is Resigned");
    }

    if (data.resignDate) {
      if (!isValidIsoDate(data.resignDate)) {
        addIssue("resignDate", "Enter a valid Resign Date");
      } else if (
        data.joiningDate &&
        isValidIsoDate(data.joiningDate) &&
        data.resignDate < data.joiningDate
      ) {
        addIssue("resignDate", "Resign Date cannot be before Joining Date");
      }
    }

    if (isContractor && !data.contractorId) {
      addIssue(
        "contractorId",
        "Please select a Contractor from Contractor Master"
      );
    }
  });

function normalizeEmployeePayload(payload = {}) {
  const companyId =
    String(payload.companyId || "").trim() ||
    "01 - Shayona Glass Decor Pvt Ltd";
  const departmentId = String(payload.departmentId || "").trim();
  const designationId = String(payload.designationId || "").trim();
  const categoryId = String(payload.categoryId || "").trim() || "01 - DEMO";
  const isContractor = isContractorCategory(categoryId);
  const rawContractorId = String(payload.contractorId || "").trim();
  const contractorId =
    isContractor && rawContractorId
      ? Number(rawContractorId) || rawContractorId
      : null;
  const hasPhotoField =
    Object.prototype.hasOwnProperty.call(payload, "photo") &&
    payload.photo !== undefined;

  const employeeCode = String(
    payload.employeeCode || payload.userId || ""
  ).trim();

  return {
    employeeCode,
    codeAlias: String(payload.codeAlias || "").trim(),
    name: String(payload.name || "").trim(),
    fatherName: String(payload.fatherName || "").trim(),
    dateOfBirthEnabled: parseBooleanField(payload.dateOfBirthEnabled, false),
    dateOfBirth: String(payload.dateOfBirth || "").trim(),
    sex: payload.sex === "F" ? "F" : "M",
    email: String(payload.email || "")
      .trim()
      .toLowerCase(),
    qualification: String(payload.qualification || "").trim(),
    permanentAddress: String(payload.permanentAddress || "").trim(),
    localAddress: String(payload.localAddress || "").trim(),
    city: String(payload.city || "").trim(),
    pin: String(payload.pin || "").trim(),
    state: String(payload.state || "").trim(),
    mobile: String(payload.mobile || "").trim(),
    experienceHistory: String(payload.experienceHistory || "").trim(),
    aadhaarNo: String(payload.aadhaarNo || "").trim(),
    panNo: String(payload.panNo || "")
      .trim()
      .toUpperCase(),
    ...(hasPhotoField ? { photo: String(payload.photo || "").trim() } : {}),
    companyId,
    companyName:
      String(payload.companyName || "").trim() ||
      extractLabelFromComposite(companyId, "Shayona Glass Decor Pvt Ltd"),
    departmentId,
    departmentName:
      String(payload.departmentName || "").trim() ||
      extractLabelFromComposite(departmentId, ""),
    designationId,
    designationName:
      String(payload.designationName || "").trim() ||
      extractLabelFromComposite(designationId, ""),
    categoryId,
    categoryName:
      String(payload.categoryName || "").trim() ||
      extractLabelFromComposite(categoryId, "DEMO"),
    contractorId,
    contractorName: isContractor
      ? String(payload.contractorName || "").trim()
      : "",
    otAllowed: payload.otAllowed === "N" ? "N" : "Y",
    swipeCardNo: String(payload.swipeCardNo || "").trim(),
    joiningDateEnabled: parseBooleanField(payload.joiningDateEnabled, false),
    joiningDate: String(payload.joiningDate || "").trim(),
    resignDateEnabled: parseBooleanField(payload.resignDateEnabled, false),
    resignDate: String(payload.resignDate || "").trim(),
    entryRequired: String(payload.entryRequired ?? "").trim(),
    status: ["Active", "Inactive", "Resigned"].includes(payload.status)
      ? payload.status
      : "Active",
    userId: employeeCode,
    shiftType: String(payload.shiftType || "F").trim(),
    shift1: String(payload.shift1 || "NA").trim(),
    weeklyOff1: String(payload.weeklyOff1 || "SUN").trim(),
    weeklyOff2: String(payload.weeklyOff2 || "SUN").trim(),
    saturdayOff: normalizeSaturdayArray(payload.saturdayOff),
    saturdayHalfDay: normalizeSaturdayArray(payload.saturdayHalfDay),
    showOvertime: parseBooleanField(payload.showOvertime, true)
  };
}

function validateEmployeeData(data) {
  const result = employeeSchema.safeParse(data);
  if (result.success) return null;
  return result.error.issues[0]?.message || "Invalid employee payload";
}

module.exports = {
  employeeSchema,
  isContractorCategory,
  isDepartmentCategory,
  isDesignationCategory,
  normalizeEmployeePayload,
  validateEmployeeData,
  isValidIsoDate
};
