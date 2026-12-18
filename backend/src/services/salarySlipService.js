const { getPool } = require("../config/db");
const salaryService = require("./salaryService");
const { AppError } = require("../utils/AppError");

const YEAR_MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

function formatMonthLabel(yearMonth) {
  const match = String(yearMonth || "").match(YEAR_MONTH_RE);
  if (!match) return yearMonth;
  const idx = Number(match[2]) - 1;
  return `${MONTH_NAMES[idx] || match[2]} ${match[1]}`;
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen"
];
const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eightynine".slice(0, 6), // "Eighty"
  "Ninety"
];

function twoDigitsToWords(n) {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${TENS[t]}${o ? ` ${ONES[o]}` : ""}`.trim();
}

function integerToIndianWords(num) {
  const whole = Math.floor(Math.max(0, Number(num) || 0));
  if (whole === 0) return "Zero";

  const parts = [];
  const crore = Math.floor(whole / 10000000);
  const lakh = Math.floor((whole % 10000000) / 100000);
  const thousand = Math.floor((whole % 100000) / 1000);
  const hundred = Math.floor((whole % 1000) / 100);
  const rest = whole % 100;

  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));

  return parts.join(" ").trim();
}

function amountToIndianWords(amount) {
  const safe = round2(Math.max(0, Number(amount) || 0));
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);
  if (paise > 0) {
    return `${integerToIndianWords(rupees)} Rupees and ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `${integerToIndianWords(rupees)} Rupees Only`;
}

async function getSalarySlipData({ employeeId, month }) {
  const numericEmpId = Number(employeeId);
  if (!Number.isInteger(numericEmpId) || numericEmpId <= 0) {
    throw new AppError("A valid employee is required", 400);
  }
  const cleanMonth = String(month || "").trim();
  if (!YEAR_MONTH_RE.test(cleanMonth)) {
    throw new AppError("A valid salary month (YYYY-MM) is required", 400);
  }

  const pool = getPool();
  const [empRows] = await pool.query(
    `SELECT id, employee_code, name, email, mobile, company_name,
            department_name, designation_name, category_name, contractor_name,
            swipe_card_no, joining_date, pan_no, ot_allowed
     FROM employees
     WHERE id = ?
     LIMIT 1`,
    [numericEmpId]
  );
  const emp = empRows[0];
  if (!emp) {
    throw new AppError("Employee not found", 404);
  }

  const [[transferRows], [structureRows]] = await Promise.all([
    pool.query(
      `SELECT * FROM salary_transfers
       WHERE employee_id = ? AND salary_month = ?
       LIMIT 1`,
      [numericEmpId, cleanMonth]
    ),
    pool.query(
      `SELECT * FROM salary_structures
       WHERE employee_id = ? AND salary_month = ?
       LIMIT 1`,
      [numericEmpId, cleanMonth]
    )
  ]);

  const transfer = transferRows[0] || null;
  const structure = structureRows[0] || null;

  if (!transfer && !structure) {
    throw new AppError(
      `No salary transfer or salary structure found for ${emp.name} in ${cleanMonth}`,
      404
    );
  }

  let presentDays = 0;
  let workedHours = 0;
  let overtimeHours = 0;
  let regularHours = 0;
  let perHourCharge = 0;
  let regularPay = 0;
  let overtimePay = 0;
  let allowancesAmount = 0;
  let pfAmount = 0;
  let deductionsAmount = 0;
  let netSalary = 0;
  let slipStatus = "Calculated (Pending Transfer)";
  let transferredAt = null;
  let workingHoursPerDay = Number(structure?.working_hours_per_day || 8) || 8;

  if (transfer) {
    presentDays = Number(transfer.present_days || 0);
    workedHours = Number(transfer.worked_hours || 0);
    overtimeHours = Number(transfer.overtime_hours || 0);
    regularHours = round2(Math.max(0, workedHours - overtimeHours));
    perHourCharge = Number(transfer.per_hour_charge || 0);
    regularPay = Number(transfer.regular_pay || 0);
    overtimePay = Number(transfer.overtime_pay || 0);
    allowancesAmount = Number(transfer.allowances_amount || 0);
    pfAmount = Number(transfer.pf_amount || 0);
    deductionsAmount = Number(transfer.deductions_amount || 0);
    netSalary = Number(transfer.net_salary || 0);
    slipStatus = transfer.status || "Transferred";
    transferredAt = transfer.transferred_at || null;
  } else {
    const { allEntries } = await salaryService.computePeriodEntries({
      mode: "monthly",
      month: cleanMonth
    });
    const entry = allEntries.find(
      (item) => Number(item.employeeId) === numericEmpId
    );
    if (!entry) {
      throw new AppError(
        `No active salary structure found for ${emp.name} in ${cleanMonth}`,
        404
      );
    }
    presentDays = entry.presentDays;
    workedHours = entry.workedHours;
    regularHours = entry.regularHours;
    overtimeHours = entry.overtimeHours;
    perHourCharge = entry.perHourCharge;
    regularPay = entry.basePay;
    overtimePay = entry.overtimePay;
    allowancesAmount = entry.additionsAmount;
    pfAmount = entry.pfAmount;
    deductionsAmount = entry.deductionsAmount;
    netSalary = entry.netTransferPay;
    workingHoursPerDay = entry.workingHoursPerDay;
  }

  const earnings = [
    {
      label: `Regular Hours Pay (${regularHours} hrs @ ${perHourCharge.toFixed(2)}/hr)`,
      amount: round2(regularPay)
    }
  ];

  if (overtimePay > 0 || overtimeHours > 0) {
    earnings.push({
      label: `Overtime Pay (${overtimeHours} hrs @ ${perHourCharge.toFixed(2)}/hr)`,
      amount: round2(overtimePay)
    });
  }

  const structHra = Number(structure?.hra || 0);
  const structAllowances = Number(structure?.allowances || 0);
  const structMedical =
    structure?.medical_option === "Yes"
      ? Number(structure?.medical_amount || 0)
      : 0;
  const structAdditions = round2(structHra + structAllowances + structMedical);

  if (allowancesAmount > 0) {
    if (structure && structAdditions === round2(allowancesAmount)) {
      if (structHra > 0) {
        earnings.push({
          label: "House Rent Allowance (HRA)",
          amount: round2(structHra)
        });
      }
      if (structAllowances > 0) {
        earnings.push({
          label: "Other Allowances",
          amount: round2(structAllowances)
        });
      }
      if (structMedical > 0) {
        earnings.push({
          label: "Medical Allowance",
          amount: round2(structMedical)
        });
      }
    } else {
      earnings.push({
        label: "Allowances & Benefits",
        amount: round2(allowancesAmount)
      });
    }
  }

  const deductions = [];
  if (pfAmount > 0) {
    deductions.push({ label: "Provident Fund (PF)", amount: round2(pfAmount) });
  }
  if (deductionsAmount > 0) {
    deductions.push({
      label: "Other Deductions",
      amount: round2(deductionsAmount)
    });
  }
  if (deductions.length === 0) {
    deductions.push({ label: "No Deductions", amount: 0 });
  }

  const grossEarnings = round2(
    earnings.reduce((sum, item) => sum + Number(item.amount || 0), 0)
  );
  const totalDeductions = round2(
    deductions.reduce((sum, item) => sum + Number(item.amount || 0), 0)
  );

  return {
    slipNumber: `SLP-${cleanMonth.replace("-", "")}-${emp.employee_code}`,
    salaryMonth: cleanMonth,
    monthLabel: formatMonthLabel(cleanMonth),
    companyName: emp.company_name || "Shayona Glass Decor Pvt Ltd",
    status: slipStatus,
    transferredAt,
    generatedAt: new Date().toISOString(),
    employee: {
      id: String(emp.id),
      employeeCode: emp.employee_code || "",
      name: emp.name || "",
      email: emp.email || "",
      mobile: emp.mobile || "",
      departmentName: transfer?.department_name || emp.department_name || "",
      designationName: emp.designation_name || "",
      categoryName: emp.category_name || "",
      contractorName: emp.contractor_name || "",
      swipeCardNo: emp.swipe_card_no || "",
      joiningDate: emp.joining_date || "",
      panNo: emp.pan_no || "",
      otAllowed: emp.ot_allowed || "N"
    },
    attendance: {
      payBasis: "Per Hour",
      workingHoursPerDay,
      presentDays,
      workedHours,
      regularHours,
      overtimeHours,
      perHourCharge
    },
    earnings,
    deductions,
    totals: {
      grossEarnings,
      totalDeductions,
      netSalary: round2(netSalary),
      amountInWords: amountToIndianWords(netSalary)
    }
  };
}

async function getMonthlySalarySlipsData({
  month = "",
  fromMonth = "",
  toMonth = "",
  department = "",
  search = "",
  source = "auto"
} = {}) {
  const cleanFrom =
    String(fromMonth || "").trim() || String(month || "").trim();
  const cleanTo = String(toMonth || "").trim() || cleanFrom;
  if (!YEAR_MONTH_RE.test(cleanFrom) || !YEAR_MONTH_RE.test(cleanTo)) {
    throw new AppError("A valid salary month (YYYY-MM) is required", 400);
  }
  if (cleanFrom > cleanTo) {
    throw new AppError("From month cannot be after To month", 400);
  }

  const targets = [];
  const seenKeys = new Set();

  if (source === "transfers" || source === "auto") {
    const { transfers } = await salaryService.listSalaryTransfers({
      fromMonth: cleanFrom,
      toMonth: cleanTo,
      department,
      search
    });
    for (const t of transfers) {
      const key = `${t.employeeId}::${t.salaryMonth}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        targets.push({ employeeId: t.employeeId, month: t.salaryMonth });
      }
    }
  }

  if (source !== "transfers") {
    // Include active monthly structures when downloading from Month-wise Salary Count
    const { entries } = await salaryService.calculateSalarySummary({
      mode: "monthly",
      month: cleanFrom,
      department,
      search
    });
    for (const entry of entries) {
      const key = `${entry.employeeId}::${cleanFrom}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        targets.push({ employeeId: entry.employeeId, month: cleanFrom });
      }
    }
  }

  if (targets.length === 0) {
    const label =
      cleanFrom === cleanTo ? cleanFrom : `${cleanFrom} to ${cleanTo}`;
    throw new AppError(`No salary slips found for ${label}`, 404);
  }

  const slips = [];
  for (const target of targets) {
    slips.push(await getSalarySlipData(target));
  }

  const rangeLabel =
    cleanFrom === cleanTo ? cleanFrom : `${cleanFrom}_to_${cleanTo}`;
  return { slips, rangeLabel };
}

module.exports = {
  getSalarySlipData,
  getMonthlySalarySlipsData,
  amountToIndianWords
};
