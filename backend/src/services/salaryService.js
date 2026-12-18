const SalaryStructureModel = require("../models/SalaryStructureModel");
const SalaryTransferModel = require("../models/SalaryTransferModel");
const EmployeeModel = require("../models/EmployeeModel");
const { getPool, withTransaction } = require("../config/db");
const { AppError } = require("../utils/AppError");
const { buildPaginationMeta } = require("../utils/pagination");

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

function validateIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1000) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function nextIsoDate(date) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

function resolvePeriodRange(mode, date, month) {
  if (mode === "daily") {
    if (!validateIsoDate(date)) {
      throw new AppError("A valid date (YYYY-MM-DD) is required", 400);
    }
    return {
      periodStart: `${date} 00:00:00`,
      periodEndExclusive: `${nextIsoDate(date)} 00:00:00`,
      periodLabel: date
    };
  }

  if (mode === "monthly") {
    const match = String(month || "").match(/^(\d{4})-(0[1-9]|1[0-2])$/);
    if (!match) {
      throw new AppError("A valid month (YYYY-MM) is required", 400);
    }
    const year = Number(match[1]);
    const mon = Number(match[2]);
    const nextYear = mon === 12 ? year + 1 : year;
    const nextMonth = mon === 12 ? 1 : mon + 1;
    return {
      periodStart: `${month}-01 00:00:00`,
      periodEndExclusive: `${nextYear}-${String(nextMonth).padStart(2, "0")}-01 00:00:00`,
      periodLabel: month
    };
  }

  throw new AppError("Calculation mode must be 'daily' or 'monthly'", 400);
}

function mapSalaryRow(row) {
  if (!row) return null;
  const salaryType = "Per Hour";
  const workingDaysPerMonth = Number(row.working_days_per_month || 26) || 26;
  const workingHoursPerDay = Number(row.working_hours_per_day || 8) || 8;
  const rawPerHour = Number(row.per_hour_charge || 0);
  const hra = Number(row.hra || 0);
  const allowances = Number(row.allowances || 0);
  const deductions = Number(row.deductions || 0);
  const medicalOption = row.medical_option || "No";
  const medicalAmount =
    medicalOption === "Yes" ? Number(row.medical_amount || 0) : 0;
  const pfAmount = Number(row.pf_amount || 0);
  const basicSalary = Number(row.basic_salary || 0);
  const rawPerDay = Number(row.per_day_salary || 0);

  const computedPerHourCharge =
    rawPerHour > 0
      ? rawPerHour
      : rawPerDay > 0
        ? round2(rawPerDay / workingHoursPerDay)
        : round2(basicSalary / (workingDaysPerMonth * workingHoursPerDay));
  const computedPerDaySalary =
    rawPerDay > 0
      ? rawPerDay
      : round2(computedPerHourCharge * workingHoursPerDay);
  const effectiveBasic =
    basicSalary > 0
      ? basicSalary
      : round2(computedPerDaySalary * workingDaysPerMonth);

  const grossSalary = round2(effectiveBasic + hra + allowances + medicalAmount);
  const netSalary = round2(grossSalary - deductions - pfAmount);

  return {
    id: String(row.id),
    employeeId: String(row.employee_id),
    employeeCode: row.employee_code,
    employeeName: row.employee_name,
    salaryMonth: row.salary_month || "",
    effectiveDate: row.effective_date || "",
    departmentName: row.department_name || "",
    otAllowed: row.ot_allowed || "Y",
    salaryType,
    basicSalary: effectiveBasic,
    perDaySalary: computedPerDaySalary,
    perHourCharge: computedPerHourCharge,
    workingDaysPerMonth,
    workingHoursPerDay,
    computedPerDaySalary,
    computedPerHourCharge,
    monthlySalary: netSalary,
    hra,
    allowances,
    deductions,
    medicalOption,
    medicalAmount: Number(row.medical_amount || 0),
    pfAmount,
    status: row.status,
    grossSalary,
    netSalary
  };
}

function buildSalaryFilterSql({
  search = "",
  department = "",
  status = "",
  salaryMonth = ""
}) {
  const clauses = [];
  const params = [];
  const term = String(search || "").trim();
  if (term) {
    clauses.push(
      "(LOWER(e.employee_code) LIKE ? OR LOWER(e.name) LIKE ? OR LOWER(e.department_name) LIKE ?)"
    );
    const like = `%${term.toLowerCase()}%`;
    params.push(like, like, like);
  }
  const dept = String(department || "").trim();
  if (dept && dept !== "ALL") {
    clauses.push("e.department_name = ?");
    params.push(dept);
  }
  if (status) {
    clauses.push("ss.status = ?");
    params.push(status);
  }
  const cleanMonth = String(salaryMonth || "").trim();
  if (cleanMonth && cleanMonth !== "ALL") {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(cleanMonth)) {
      throw new AppError("A valid salary month (YYYY-MM) is required", 400);
    }
    clauses.push("ss.salary_month = ?");
    params.push(cleanMonth);
  }
  return {
    whereSql: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "",
    params
  };
}

function resolveSalaryFilterMonth({ salaryMonth = "", year = "", month = "" }) {
  const clean = String(salaryMonth || "").trim();
  if (clean) return clean;
  if (year && month && String(month) !== "ALL") {
    const y = Number(year);
    const m = Number(month);
    if (
      !Number.isInteger(y) ||
      y < 2000 ||
      y > 2100 ||
      !Number.isInteger(m) ||
      m < 1 ||
      m > 12
    ) {
      throw new AppError("A valid year and month are required", 400);
    }
    return `${y}-${String(m).padStart(2, "0")}`;
  }
  return "";
}

async function listSalaries({
  search = "",
  department = "",
  status = "",
  salaryMonth = "",
  year = "",
  month = "",
  limit = null,
  offset = 0,
  page = 1
} = {}) {
  const pool = getPool();
  const resolvedMonth = resolveSalaryFilterMonth({ salaryMonth, year, month });
  const { whereSql, params } = buildSalaryFilterSql({
    search,
    department,
    status,
    salaryMonth: resolvedMonth
  });
  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS cnt FROM salary_structures ss JOIN employees e ON e.id = ss.employee_id ${whereSql}`,
    params
  );
  const queryParams = [...params];
  let limitSql = "";
  if (Number.isInteger(Number(limit)) && Number(limit) > 0) {
    limitSql = "LIMIT ? OFFSET ?";
    queryParams.push(Number(limit), Number(offset || 0));
  }
  const [rows] = await pool.query(
    `SELECT ss.*, e.employee_code AS employee_code, e.name AS employee_name, e.department_name AS department_name, e.ot_allowed AS ot_allowed
     FROM salary_structures ss
     JOIN employees e ON e.id = ss.employee_id
     ${whereSql}
     ORDER BY e.employee_code ASC ${limitSql}`,
    queryParams
  );
  return {
    salaries: rows.map(mapSalaryRow),
    pagination: buildPaginationMeta(Number(countRows[0]?.cnt || 0), {
      limit,
      page
    })
  };
}

async function getSalaryByIdOrFail(id) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT ss.*, e.employee_code AS employee_code, e.name AS employee_name, e.department_name AS department_name, e.ot_allowed AS ot_allowed
     FROM salary_structures ss JOIN employees e ON e.id = ss.employee_id
     WHERE ss.id = ? LIMIT 1`,
    [Number(id)]
  );
  if (!rows[0]) throw new AppError("Salary structure not found", 404);
  return mapSalaryRow(rows[0]);
}

async function assertValidEmployeeForSalary(employeeId, department = "") {
  const employee = await EmployeeModel.findById(employeeId);
  if (!employee) {
    throw new AppError("Employee not found", 404);
  }
  const dept = String(department || "").trim();
  if (dept && dept !== "ALL" && employee.departmentName !== dept) {
    throw new AppError(
      "Selected employee does not belong to the chosen department",
      400
    );
  }
  return employee;
}

function toSalaryDbPayload(data) {
  return {
    employee_id: data.employeeId,
    salary_month: data.salaryMonth,
    effective_date: data.effectiveDate,
    salary_type: data.salaryType || "Per Hour",
    basic_salary: data.basicSalary,
    per_day_salary: data.perDaySalary || 0,
    per_hour_charge: data.perHourCharge || 0,
    working_days_per_month: data.workingDaysPerMonth || 26,
    working_hours_per_day: data.workingHoursPerDay || 8,
    hra: data.hra,
    allowances: data.allowances,
    deductions: data.deductions,
    medical_option: data.medicalOption,
    medical_amount: data.medicalOption === "Yes" ? data.medicalAmount : 0,
    pf_amount: data.pfAmount,
    status: data.status
  };
}

async function createSalary(data) {
  await assertValidEmployeeForSalary(data.employeeId, data.department);
  if (
    await SalaryStructureModel.findOne({
      employee_id: data.employeeId,
      salary_month: data.salaryMonth
    })
  ) {
    throw new AppError(
      `Salary structure already exists for this employee in ${data.salaryMonth}`,
      409
    );
  }
  const created = await SalaryStructureModel.create(toSalaryDbPayload(data));
  return getSalaryByIdOrFail(created.id);
}

async function updateSalary(id, data) {
  await getSalaryByIdOrFail(id);
  await assertValidEmployeeForSalary(data.employeeId, data.department);
  const existing = await SalaryStructureModel.findOne({
    employee_id: data.employeeId,
    salary_month: data.salaryMonth
  });
  if (existing && String(existing.id) !== String(id)) {
    throw new AppError(
      `Salary structure already exists for this employee in ${data.salaryMonth}`,
      409
    );
  }
  await SalaryStructureModel.update(id, toSalaryDbPayload(data));
  return getSalaryByIdOrFail(id);
}

async function deleteSalary(id) {
  const existing = await getSalaryByIdOrFail(id);
  await SalaryStructureModel.remove(id);
  return existing;
}

function aggregateAttendanceByEmployee(
  punchRows,
  otAllowedByEmpId,
  hoursPerDayByEmpId
) {
  const punchesByEmpAndDate = new Map();
  for (const row of punchRows) {
    const empId = String(row.employee_id);
    const dateKey = row.punch_date;
    const ms = Number(row.epoch_ms);
    if (!punchesByEmpAndDate.has(empId)) {
      punchesByEmpAndDate.set(empId, new Map());
    }
    const empDates = punchesByEmpAndDate.get(empId);
    if (!empDates.has(dateKey)) {
      empDates.set(dateKey, []);
    }
    empDates.get(dateKey).push(ms);
  }

  const metricsByEmpId = new Map();
  for (const [empId, datesMap] of punchesByEmpAndDate.entries()) {
    let presentDays = 0;
    let totalWorkedHours = 0;
    let regularHours = 0;
    let overtimeHours = 0;
    const otAllowed = otAllowedByEmpId.get(empId) === "Y";
    const stdHours = Number(hoursPerDayByEmpId.get(empId) || 8) || 8;

    for (const dayTimestamps of datesMap.values()) {
      presentDays += 1;
      let dayHours = 0;
      for (let i = 0; i + 1 < dayTimestamps.length; i += 2) {
        const diffHours = (dayTimestamps[i + 1] - dayTimestamps[i]) / 3600000;
        if (diffHours > 0) dayHours += diffHours;
      }
      totalWorkedHours += dayHours;
      if (otAllowed && dayHours > stdHours) {
        regularHours += stdHours;
        overtimeHours += dayHours - stdHours;
      } else {
        regularHours += dayHours;
      }
    }

    metricsByEmpId.set(empId, {
      presentDays,
      workedHours: round2(totalWorkedHours),
      regularHours: round2(regularHours),
      overtimeHours: round2(overtimeHours)
    });
  }
  return metricsByEmpId;
}

async function computePeriodEntries({
  mode = "monthly",
  date = "",
  month = "",
  department = "",
  search = ""
} = {}) {
  const { periodStart, periodEndExclusive, periodLabel } = resolvePeriodRange(
    mode,
    date,
    month
  );
  const targetSalaryMonth = mode === "daily" ? date.slice(0, 7) : month;
  const pool = getPool();
  const { whereSql, params } = buildSalaryFilterSql({
    search,
    department,
    status: "Active",
    salaryMonth: targetSalaryMonth
  });

  const [structureRows] = await pool.query(
    `SELECT ss.*, e.employee_code AS employee_code, e.name AS employee_name, e.department_name AS department_name, e.ot_allowed AS ot_allowed
     FROM salary_structures ss
     JOIN employees e ON e.id = ss.employee_id
     ${whereSql}
     ORDER BY e.employee_code ASC`,
    params
  );

  const structures = structureRows.map(mapSalaryRow);
  const employeeIds = structures.map((s) => Number(s.employeeId));
  let punchRows = [];
  if (employeeIds.length > 0) {
    const placeholders = employeeIds.map(() => "?").join(", ");
    const [rows] = await pool.query(
      `SELECT employee_id,
              DATE_FORMAT(punch_at, '%Y-%m-%d') AS punch_date,
              UNIX_TIMESTAMP(punch_at) * 1000 AS epoch_ms
       FROM attendance_punches
       WHERE employee_id IN (${placeholders}) AND punch_at >= ? AND punch_at < ?
       ORDER BY employee_id ASC, punch_at ASC, id ASC`,
      [...employeeIds, periodStart, periodEndExclusive]
    );
    punchRows = rows;
  }

  const otAllowedMap = new Map(
    structures.map((s) => [s.employeeId, s.otAllowed])
  );
  const hoursMap = new Map(
    structures.map((s) => [s.employeeId, s.workingHoursPerDay])
  );
  const attendanceMetrics = aggregateAttendanceByEmployee(
    punchRows,
    otAllowedMap,
    hoursMap
  );

  const allEntries = structures.map((s) => {
    const att = attendanceMetrics.get(s.employeeId) || {
      presentDays: 0,
      workedHours: 0,
      regularHours: 0,
      overtimeHours: 0
    };

    const overtimePay =
      s.otAllowed === "Y"
        ? round2(att.overtimeHours * s.computedPerHourCharge)
        : 0;
    const totalPay = round2(att.workedHours * s.computedPerHourCharge);
    const basePay = round2(totalPay - overtimePay);
    const additionsAmount =
      att.workedHours > 0
        ? round2(
            s.hra +
              s.allowances +
              (s.medicalOption === "Yes" ? s.medicalAmount : 0)
          )
        : 0;
    const pfAmount = att.workedHours > 0 ? s.pfAmount : 0;
    const deductionsAmount = att.workedHours > 0 ? s.deductions : 0;
    const netTransferPay =
      att.workedHours > 0
        ? Math.max(
            0,
            round2(totalPay + additionsAmount - pfAmount - deductionsAmount)
          )
        : 0;

    return {
      salaryId: s.id,
      employeeId: s.employeeId,
      employeeCode: s.employeeCode,
      employeeName: s.employeeName,
      departmentName: s.departmentName,
      salaryType: s.salaryType,
      otAllowed: s.otAllowed,
      workingDaysPerMonth: s.workingDaysPerMonth,
      workingHoursPerDay: s.workingHoursPerDay,
      perDaySalary: s.computedPerDaySalary,
      perHourCharge: s.computedPerHourCharge,
      monthlySalary: s.monthlySalary,
      presentDays: att.presentDays,
      workedHours: att.workedHours,
      regularHours: att.regularHours,
      overtimeHours: att.overtimeHours,
      basePay,
      overtimePay,
      totalPay,
      additionsAmount,
      pfAmount,
      deductionsAmount,
      netTransferPay
    };
  });

  return { periodLabel, allEntries };
}

async function calculateSalarySummary({
  mode = "monthly",
  date = "",
  month = "",
  department = "",
  search = "",
  limit = null,
  offset = 0,
  page = 1
} = {}) {
  const { periodLabel, allEntries } = await computePeriodEntries({
    mode,
    date,
    month,
    department,
    search
  });

  const summary = allEntries.reduce(
    (acc, item) => ({
      totalEmployees: acc.totalEmployees + 1,
      presentEmployees: acc.presentEmployees + (item.presentDays > 0 ? 1 : 0),
      totalWorkedHours: round2(acc.totalWorkedHours + item.workedHours),
      totalOvertimeHours: round2(acc.totalOvertimeHours + item.overtimeHours),
      totalBasePay: round2(acc.totalBasePay + item.basePay),
      totalOvertimePay: round2(acc.totalOvertimePay + item.overtimePay),
      totalPayable: round2(acc.totalPayable + item.totalPay)
    }),
    {
      totalEmployees: 0,
      presentEmployees: 0,
      totalWorkedHours: 0,
      totalOvertimeHours: 0,
      totalBasePay: 0,
      totalOvertimePay: 0,
      totalPayable: 0
    }
  );

  const numericLimit = Number(limit);
  const start = Number(offset || 0);
  const pagedEntries =
    Number.isInteger(numericLimit) && numericLimit > 0
      ? allEntries.slice(start, start + numericLimit)
      : allEntries;

  return {
    mode,
    period: periodLabel,
    summary,
    entries: pagedEntries,
    pagination: buildPaginationMeta(allEntries.length, { limit, page })
  };
}

function mapSalaryTransferRow(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    employeeId: String(row.employee_id),
    employeeCode: row.employee_code,
    employeeName: row.employee_name,
    salaryMonth: row.salary_month,
    departmentName: row.department_name || "",
    perHourCharge: Number(row.per_hour_charge || 0),
    presentDays: Number(row.present_days || 0),
    workedHours: Number(row.worked_hours || 0),
    overtimeHours: Number(row.overtime_hours || 0),
    regularPay: Number(row.regular_pay || 0),
    overtimePay: Number(row.overtime_pay || 0),
    hoursPay: round2(
      Number(row.regular_pay || 0) + Number(row.overtime_pay || 0)
    ),
    allowancesAmount: Number(row.allowances_amount || 0),
    pfAmount: Number(row.pf_amount || 0),
    deductionsAmount: Number(row.deductions_amount || 0),
    netSalary: Number(row.net_salary || 0),
    status: row.status || "Transferred",
    transferredAt: row.transferred_at
  };
}

const YEAR_MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const MAX_TRANSFER_MONTHS = 24;

function assertValidYearMonth(value, label = "Month") {
  const clean = String(value || "").trim();
  const match = clean.match(YEAR_MONTH_RE);
  if (!match) {
    throw new AppError(
      `A valid ${label.toLowerCase()} (YYYY-MM) is required`,
      400
    );
  }
  return {
    value: clean,
    year: Number(match[1]),
    month: Number(match[2])
  };
}

function enumerateYearMonths(fromMonth, toMonth) {
  const from = assertValidYearMonth(fromMonth, "From month");
  const to = assertValidYearMonth(toMonth, "To month");
  if (from.value > to.value) {
    throw new AppError("From month cannot be after To month", 400);
  }
  const totalMonths = (to.year - from.year) * 12 + (to.month - from.month) + 1;
  if (totalMonths > MAX_TRANSFER_MONTHS) {
    throw new AppError(
      `Month range cannot exceed ${MAX_TRANSFER_MONTHS} months`,
      400
    );
  }
  const list = [];
  let y = from.year;
  let m = from.month;
  for (let i = 0; i < totalMonths; i += 1) {
    list.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return list;
}

async function listSalaryTransfers({
  month = "",
  fromMonth = "",
  toMonth = "",
  department = "",
  search = "",
  limit = null,
  offset = 0,
  page = 1
} = {}) {
  const pool = getPool();
  const clauses = [];
  const params = [];

  const cleanFrom = String(fromMonth || "").trim();
  const cleanTo = String(toMonth || "").trim();
  const cleanMonth = String(month || "").trim();

  if (cleanFrom || cleanTo) {
    if (cleanFrom) {
      assertValidYearMonth(cleanFrom, "From month");
      clauses.push("st.salary_month >= ?");
      params.push(cleanFrom);
    }
    if (cleanTo) {
      assertValidYearMonth(cleanTo, "To month");
      clauses.push("st.salary_month <= ?");
      params.push(cleanTo);
    }
    if (cleanFrom && cleanTo && cleanFrom > cleanTo) {
      throw new AppError("From month cannot be after To month", 400);
    }
  } else if (cleanMonth) {
    assertValidYearMonth(cleanMonth, "Month");
    clauses.push("st.salary_month = ?");
    params.push(cleanMonth);
  }

  const dept = String(department || "").trim();
  if (dept && dept !== "ALL") {
    clauses.push("st.department_name = ?");
    params.push(dept);
  }

  const term = String(search || "").trim();
  if (term) {
    clauses.push(
      "(LOWER(e.employee_code) LIKE ? OR LOWER(e.name) LIKE ? OR LOWER(st.department_name) LIKE ?)"
    );
    const like = `%${term.toLowerCase()}%`;
    params.push(like, like, like);
  }

  const whereSql = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const [summaryRows] = await pool.query(
    `SELECT COUNT(*) AS total_count,
            COALESCE(SUM(st.worked_hours), 0) AS total_worked_hours,
            COALESCE(SUM(st.pf_amount + st.deductions_amount), 0) AS total_deductions_pf,
            COALESCE(SUM(st.net_salary), 0) AS total_net_salary
     FROM salary_transfers st
     JOIN employees e ON e.id = st.employee_id
     ${whereSql}`,
    params
  );

  const queryParams = [...params];
  let limitSql = "";
  if (Number.isInteger(Number(limit)) && Number(limit) > 0) {
    limitSql = "LIMIT ? OFFSET ?";
    queryParams.push(Number(limit), Number(offset || 0));
  }

  const [rows] = await pool.query(
    `SELECT st.*, e.employee_code AS employee_code, e.name AS employee_name
     FROM salary_transfers st
     JOIN employees e ON e.id = st.employee_id
     ${whereSql}
     ORDER BY st.salary_month DESC, e.employee_code ASC ${limitSql}`,
    queryParams
  );

  const totalCount = Number(summaryRows[0]?.total_count || 0);
  return {
    transfers: rows.map(mapSalaryTransferRow),
    summary: {
      totalEmployees: totalCount,
      totalWorkedHours: round2(summaryRows[0]?.total_worked_hours || 0),
      totalDeductionsAndPf: round2(summaryRows[0]?.total_deductions_pf || 0),
      totalNetTransferred: round2(summaryRows[0]?.total_net_salary || 0)
    },
    pagination: buildPaginationMeta(totalCount, { limit, page })
  };
}

async function transferMonthlySalaries({
  month = "",
  fromMonth = "",
  toMonth = "",
  department = "",
  transferredBy = null
} = {}) {
  const startInput =
    String(fromMonth || "").trim() ||
    String(toMonth || "").trim() ||
    String(month || "").trim();
  const endInput =
    String(toMonth || "").trim() ||
    String(fromMonth || "").trim() ||
    String(month || "").trim();
  const months = enumerateYearMonths(startInput, endInput);
  const firstMonth = months[0];
  const lastMonth = months[months.length - 1];
  const rangeLabel =
    firstMonth === lastMonth ? firstMonth : `${firstMonth} to ${lastMonth}`;

  let transferredCount = 0;
  let skippedAlreadyTransferred = 0;
  let skippedZeroHours = 0;

  await withTransaction(async (conn) => {
    const [existingRows] = await conn.query(
      "SELECT employee_id, salary_month FROM salary_transfers WHERE salary_month >= ? AND salary_month <= ? FOR UPDATE",
      [firstMonth, lastMonth]
    );
    const existingKeys = new Set(
      existingRows.map((r) => `${r.employee_id}::${r.salary_month}`)
    );

    for (const targetMonth of months) {
      const { allEntries } = await computePeriodEntries({
        mode: "monthly",
        month: targetMonth,
        department
      });

      const eligibleEntries = allEntries.filter(
        (entry) => entry.workedHours > 0
      );
      skippedZeroHours += allEntries.length - eligibleEntries.length;

      for (const entry of eligibleEntries) {
        const key = `${entry.employeeId}::${targetMonth}`;
        if (existingKeys.has(key)) {
          skippedAlreadyTransferred += 1;
          continue;
        }
        await SalaryTransferModel.create(
          {
            employee_id: Number(entry.employeeId),
            salary_month: targetMonth,
            department_name: entry.departmentName,
            per_hour_charge: entry.perHourCharge,
            present_days: entry.presentDays,
            worked_hours: entry.workedHours,
            overtime_hours: entry.overtimeHours,
            regular_pay: entry.basePay,
            overtime_pay: entry.overtimePay,
            allowances_amount: entry.additionsAmount,
            pf_amount: entry.pfAmount,
            deductions_amount: entry.deductionsAmount,
            net_salary: entry.netTransferPay,
            status: "Transferred",
            transferred_by: transferredBy ? Number(transferredBy) : null
          },
          conn
        );
        existingKeys.add(key);
        transferredCount += 1;
      }
    }
  });

  let message;
  if (transferredCount > 0) {
    message = `Transferred ${transferredCount} monthly salary record(s) for ${rangeLabel}`;
    if (skippedAlreadyTransferred > 0) {
      message += ` (${skippedAlreadyTransferred} already transferred)`;
    }
  } else if (skippedAlreadyTransferred > 0) {
    message = `All ${skippedAlreadyTransferred} salary record(s) with attendance in ${rangeLabel} are already transferred`;
  } else {
    message = `No employees have worked attendance hours in ${rangeLabel}`;
  }

  return {
    month: rangeLabel,
    fromMonth: firstMonth,
    toMonth: lastMonth,
    monthsTransferred: months,
    transferredCount,
    skippedAlreadyTransferred,
    skippedZeroHours,
    message
  };
}

async function deleteSalaryTransfer(id) {
  const existing = await SalaryTransferModel.findById(id);
  if (!existing) {
    throw new AppError("Salary transfer record not found", 404);
  }
  await SalaryTransferModel.remove(id);
  return existing;
}

module.exports = {
  listSalaries,
  getSalaryByIdOrFail,
  createSalary,
  updateSalary,
  deleteSalary,
  computePeriodEntries,
  calculateSalarySummary,
  listSalaryTransfers,
  transferMonthlySalaries,
  deleteSalaryTransfer
};
