const { z } = require("zod");

const MAX_SALARY_AMOUNT = 9999999999.99;
const SALARY_TYPES = ["Per Hour"];
const round2 = (value) => Math.round(Number(value || 0) * 100) / 100;

function getDefaultMonthAndDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return { salaryMonth: `${y}-${m}`, today: `${y}-${m}-${d}` };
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

function parseOptionalAmount(rawValue, label) {
  if (
    rawValue === undefined ||
    rawValue === null ||
    String(rawValue).trim() === ""
  ) {
    return { value: 0, error: null };
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num < 0) {
    return { value: NaN, error: `${label} must be a non-negative number` };
  }
  if (num > MAX_SALARY_AMOUNT) {
    return {
      value: NaN,
      error: `${label} cannot exceed ${MAX_SALARY_AMOUNT}`
    };
  }
  return { value: num, error: null };
}

function validateSalaryPayload(body = {}) {
  const employeeId = Number(body.employeeId ?? body.employee_id);
  if (!Number.isInteger(employeeId) || employeeId <= 0) {
    return { error: "Employee is required" };
  }

  const defaults = getDefaultMonthAndDate();
  let salaryMonth = String(body.salaryMonth ?? body.salary_month ?? "").trim();
  if (!salaryMonth && (body.year || body.month)) {
    const y = Number(body.year);
    const m = Number(body.month);
    if (
      !Number.isInteger(y) ||
      y < 2000 ||
      y > 2100 ||
      !Number.isInteger(m) ||
      m < 1 ||
      m > 12
    ) {
      return { error: "Select a valid salary year and month" };
    }
    salaryMonth = `${y}-${String(m).padStart(2, "0")}`;
  }
  if (!salaryMonth) {
    salaryMonth = defaults.salaryMonth;
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(salaryMonth)) {
    return { error: "Salary month must be a valid YYYY-MM value" };
  }

  let effectiveDate = String(
    body.effectiveDate ?? body.effective_date ?? ""
  ).trim();
  if (!effectiveDate) {
    effectiveDate =
      salaryMonth === defaults.salaryMonth
        ? defaults.today
        : `${salaryMonth}-01`;
  }
  if (!isValidIsoDate(effectiveDate)) {
    return { error: "Effective date must be a valid YYYY-MM-DD date" };
  }

  if (
    body.salaryType !== undefined &&
    String(body.salaryType).trim() !== "" &&
    String(body.salaryType).trim() !== "Per Hour"
  ) {
    return { error: "Only Per Hour salary type is supported" };
  }
  const salaryType = "Per Hour";

  const rawDays = body.workingDaysPerMonth ?? body.working_days_per_month;
  let workingDaysPerMonth = 26;
  if (
    rawDays !== undefined &&
    rawDays !== null &&
    String(rawDays).trim() !== ""
  ) {
    const parsedDays = Number(rawDays);
    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 31) {
      return {
        error: "Working days per month must be an integer between 1 and 31"
      };
    }
    workingDaysPerMonth = parsedDays;
  }

  const rawHours = body.workingHoursPerDay ?? body.working_hours_per_day;
  let workingHoursPerDay = 8;
  if (
    rawHours !== undefined &&
    rawHours !== null &&
    String(rawHours).trim() !== ""
  ) {
    const parsedHours = Number(rawHours);
    if (!Number.isFinite(parsedHours) || parsedHours <= 0 || parsedHours > 24) {
      return { error: "Working hours per day must be between 0.5 and 24" };
    }
    workingHoursPerDay = round2(parsedHours);
  }

  const rawPerHour = body.perHourCharge ?? body.per_hour_charge;
  if (
    rawPerHour === undefined ||
    rawPerHour === null ||
    String(rawPerHour).trim() === ""
  ) {
    return { error: "Per hour charge is required" };
  }
  const perHourCharge = Number(rawPerHour);
  if (!Number.isFinite(perHourCharge) || perHourCharge <= 0) {
    return { error: "Per hour charge must be greater than 0" };
  }
  if (perHourCharge > MAX_SALARY_AMOUNT) {
    return { error: `Per hour charge cannot exceed ${MAX_SALARY_AMOUNT}` };
  }

  const perDayParsed = parseOptionalAmount(
    body.perDaySalary ?? body.per_day_salary,
    "Per day salary"
  );
  if (perDayParsed.error) return { error: perDayParsed.error };
  const perDaySalary =
    perDayParsed.value > 0
      ? perDayParsed.value
      : round2(perHourCharge * workingHoursPerDay);

  const basicParsed = parseOptionalAmount(
    body.basicSalary ?? body.basic_salary,
    "Basic salary"
  );
  if (basicParsed.error) return { error: basicParsed.error };
  const basicSalary =
    basicParsed.value > 0
      ? basicParsed.value
      : round2(perDaySalary * workingDaysPerMonth);
  if (basicSalary > MAX_SALARY_AMOUNT) {
    return { error: `Basic salary cannot exceed ${MAX_SALARY_AMOUNT}` };
  }

  const hraParsed = parseOptionalAmount(body.hra, "HRA");
  if (hraParsed.error) return { error: hraParsed.error };

  const allowancesParsed = parseOptionalAmount(body.allowances, "Allowances");
  if (allowancesParsed.error) return { error: allowancesParsed.error };

  const deductionsParsed = parseOptionalAmount(body.deductions, "Deductions");
  if (deductionsParsed.error) return { error: deductionsParsed.error };

  const medicalOption = String(
    body.medicalOption ?? body.medical_option ?? "No"
  ).trim();
  if (!["Yes", "No"].includes(medicalOption)) {
    return { error: "Invalid medical option" };
  }

  let medicalAmount = 0;
  if (medicalOption === "Yes") {
    const rawMedical = body.medicalAmount ?? body.medical_amount;
    if (
      rawMedical === undefined ||
      rawMedical === null ||
      String(rawMedical).trim() === ""
    ) {
      return { error: "Medical amount is required when Medical is Yes" };
    }
    const parsedMed = Number(rawMedical);
    if (!Number.isFinite(parsedMed) || parsedMed <= 0) {
      return {
        error: "Medical amount must be greater than 0 when Medical is Yes"
      };
    }
    if (parsedMed > MAX_SALARY_AMOUNT) {
      return { error: `Medical amount cannot exceed ${MAX_SALARY_AMOUNT}` };
    }
    medicalAmount = parsedMed;
  }

  const pfParsed = parseOptionalAmount(
    body.pfAmount ?? body.pf_amount,
    "PF amount"
  );
  if (pfParsed.error) return { error: pfParsed.error };

  const grossSalary =
    basicSalary + hraParsed.value + allowancesParsed.value + medicalAmount;
  if (deductionsParsed.value + pfParsed.value > grossSalary) {
    return { error: "Deductions and PF amount cannot exceed gross salary" };
  }

  const status = String(body.status || "Active").trim();
  const statusCheck = z.enum(["Active", "Inactive"]).safeParse(status);
  if (!statusCheck.success) {
    return { error: "Invalid status" };
  }

  const department = String(
    body.department ?? body.departmentName ?? ""
  ).trim();

  return {
    error: null,
    data: {
      employeeId,
      salaryMonth,
      effectiveDate,
      department,
      salaryType,
      basicSalary,
      perDaySalary,
      perHourCharge,
      workingDaysPerMonth,
      workingHoursPerDay,
      hra: hraParsed.value,
      allowances: allowancesParsed.value,
      deductions: deductionsParsed.value,
      medicalOption,
      medicalAmount,
      pfAmount: pfParsed.value,
      status: statusCheck.data
    }
  };
}

module.exports = {
  MAX_SALARY_AMOUNT,
  SALARY_TYPES,
  validateSalaryPayload
};
