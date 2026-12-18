const { getPool, withTransaction } = require("../config/db");
const EmployeeModel = require("../models/EmployeeModel");
const SalaryBonusModel = require("../models/SalaryBonusModel");
const SalaryIncrementModel = require("../models/SalaryIncrementModel");
const SalaryStructureModel = require("../models/SalaryStructureModel");
const { AppError } = require("../utils/AppError");
const { buildPaginationMeta } = require("../utils/pagination");

const MAX_AMOUNT = 9999999999.99;
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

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

function getTodayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

async function assertEmployeeExists(employeeId, department = "") {
  const numericId = Number(employeeId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw new AppError("Employee is required", 400);
  }
  const employee = await EmployeeModel.findById(numericId);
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

function mapBonusRow(row, lastYearBonus = null) {
  if (!row) return null;
  return {
    id: String(row.id),
    employeeId: String(row.employee_id),
    employeeCode: row.employee_code || "",
    employeeName: row.employee_name || "",
    departmentName: row.department_name || "",
    bonusYear: Number(row.bonus_year),
    bonusDate: row.bonus_date || "",
    bonusAmount: Number(row.bonus_amount || 0),
    remarks: row.remarks || "",
    lastYearBonus
  };
}

function mapIncrementRow(row, lastIncrement = null) {
  if (!row) return null;
  return {
    id: String(row.id),
    employeeId: String(row.employee_id),
    employeeCode: row.employee_code || "",
    employeeName: row.employee_name || "",
    departmentName: row.department_name || "",
    effectiveMonth: row.effective_month,
    incrementDate: row.increment_date || "",
    previousRate: Number(row.previous_rate || 0),
    incrementAmount: Number(row.increment_amount || 0),
    newRate: Number(row.new_rate || 0),
    remarks: row.remarks || "",
    lastIncrement
  };
}

function buildFilterClauses({
  search = "",
  department = "",
  extraClause = null,
  extraParam = null
}) {
  const clauses = [];
  const params = [];
  if (extraClause) {
    clauses.push(extraClause);
    params.push(extraParam);
  }
  const dept = String(department || "").trim();
  if (dept && dept !== "ALL") {
    clauses.push("e.department_name = ?");
    params.push(dept);
  }
  const term = String(search || "").trim();
  if (term) {
    clauses.push(
      "(LOWER(e.employee_code) LIKE ? OR LOWER(e.name) LIKE ? OR LOWER(e.department_name) LIKE ?)"
    );
    const like = `%${term.toLowerCase()}%`;
    params.push(like, like, like);
  }
  return {
    whereSql: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "",
    params
  };
}

async function listBonuses({
  year = "",
  department = "",
  search = "",
  limit = null,
  offset = 0,
  page = 1
} = {}) {
  const pool = getPool();
  let extraClause = null;
  let extraParam = null;
  if (year && String(year) !== "ALL") {
    const parsedYear = Number(year);
    if (
      !Number.isInteger(parsedYear) ||
      parsedYear < 2000 ||
      parsedYear > 2100
    ) {
      throw new AppError("A valid year is required", 400);
    }
    extraClause = "b.bonus_year = ?";
    extraParam = parsedYear;
  }

  const { whereSql, params } = buildFilterClauses({
    search,
    department,
    extraClause,
    extraParam
  });

  const [summaryRows] = await pool.query(
    `SELECT COUNT(*) AS cnt, COALESCE(SUM(b.bonus_amount), 0) AS total_amount
     FROM salary_bonuses b
     JOIN employees e ON e.id = b.employee_id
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
    `SELECT b.*, e.employee_code, e.name AS employee_name, e.department_name
     FROM salary_bonuses b
     JOIN employees e ON e.id = b.employee_id
     ${whereSql}
     ORDER BY b.bonus_year DESC, e.employee_code ASC ${limitSql}`,
    queryParams
  );

  const employeeIds = [...new Set(rows.map((r) => Number(r.employee_id)))];
  const prevByEmp = new Map();
  if (employeeIds.length > 0) {
    const placeholders = employeeIds.map(() => "?").join(", ");
    const [allEmpBonuses] = await pool.query(
      `SELECT * FROM salary_bonuses
       WHERE employee_id IN (${placeholders})
       ORDER BY bonus_year DESC`,
      employeeIds
    );
    for (const prev of allEmpBonuses) {
      const empKey = String(prev.employee_id);
      if (!prevByEmp.has(empKey)) prevByEmp.set(empKey, []);
      prevByEmp.get(empKey).push({
        id: String(prev.id),
        bonusYear: Number(prev.bonus_year),
        bonusDate: prev.bonus_date || "",
        bonusAmount: Number(prev.bonus_amount || 0),
        remarks: prev.remarks || ""
      });
    }
  }

  const bonuses = rows.map((row) => {
    const history = prevByEmp.get(String(row.employee_id)) || [];
    const currentYear = Number(row.bonus_year);
    const exactLastYear = history.find((h) => h.bonusYear === currentYear - 1);
    const mostRecentPrev =
      exactLastYear || history.find((h) => h.bonusYear < currentYear) || null;
    return mapBonusRow(row, mostRecentPrev);
  });

  const totalCount = Number(summaryRows[0]?.cnt || 0);
  return {
    bonuses,
    summary: {
      totalEmployees: totalCount,
      totalBonusAmount: round2(summaryRows[0]?.total_amount || 0)
    },
    pagination: buildPaginationMeta(totalCount, { limit, page })
  };
}

async function getBonusHistory({ employeeId, year }) {
  await assertEmployeeExists(employeeId);
  const targetYear = year ? Number(year) : new Date().getFullYear();
  if (!Number.isInteger(targetYear) || targetYear < 2000 || targetYear > 2100) {
    throw new AppError("A valid bonus year is required", 400);
  }

  const [rows] = await getPool().query(
    `SELECT * FROM salary_bonuses
     WHERE employee_id = ? AND bonus_year < ?
     ORDER BY bonus_year DESC`,
    [Number(employeeId), targetYear]
  );

  const previousBonuses = rows.map((r) => ({
    id: String(r.id),
    bonusYear: Number(r.bonus_year),
    bonusDate: r.bonus_date || "",
    bonusAmount: Number(r.bonus_amount || 0),
    remarks: r.remarks || ""
  }));

  const exactLastYear =
    previousBonuses.find((b) => b.bonusYear === targetYear - 1) ||
    previousBonuses[0] ||
    null;

  return {
    targetYear,
    lastYearBonus: exactLastYear,
    previousBonuses
  };
}

async function createBonus(body = {}, createdBy = null) {
  const employee = await assertEmployeeExists(
    body.employeeId ?? body.employee_id,
    body.department
  );
  const bonusYear = Number(body.bonusYear ?? body.bonus_year);
  if (!Number.isInteger(bonusYear) || bonusYear < 2000 || bonusYear > 2100) {
    throw new AppError("Bonus year must be between 2000 and 2100", 400);
  }

  const rawDate =
    String(body.bonusDate ?? body.bonus_date ?? "").trim() || getTodayIso();
  if (!isValidIsoDate(rawDate)) {
    throw new AppError("Bonus date must be a valid YYYY-MM-DD date", 400);
  }

  const rawAmount = body.bonusAmount ?? body.bonus_amount;
  if (
    rawAmount === undefined ||
    rawAmount === null ||
    String(rawAmount).trim() === ""
  ) {
    throw new AppError("Bonus amount is required", 400);
  }
  const bonusAmount = Number(rawAmount);
  if (
    !Number.isFinite(bonusAmount) ||
    bonusAmount <= 0 ||
    bonusAmount > MAX_AMOUNT
  ) {
    throw new AppError("Bonus amount must be greater than 0", 400);
  }

  const remarks = String(body.remarks || "")
    .trim()
    .slice(0, 255);

  const existing = await SalaryBonusModel.findOne({
    employee_id: employee.id,
    bonus_year: bonusYear
  });
  if (existing) {
    throw new AppError(
      `Bonus already exists for this employee in ${bonusYear}`,
      409
    );
  }

  const created = await SalaryBonusModel.create({
    employee_id: employee.id,
    bonus_year: bonusYear,
    bonus_date: rawDate,
    bonus_amount: round2(bonusAmount),
    remarks,
    created_by: createdBy ? Number(createdBy) : null
  });

  const { lastYearBonus } = await getBonusHistory({
    employeeId: employee.id,
    year: bonusYear
  });

  return mapBonusRow(
    {
      ...created,
      employee_id: created.employeeId,
      bonus_year: created.bonusYear,
      bonus_date: created.bonusDate,
      bonus_amount: created.bonusAmount,
      employee_code: employee.employeeCode,
      employee_name: employee.name,
      department_name: employee.departmentName
    },
    lastYearBonus
  );
}

async function deleteBonus(id) {
  const existing = await SalaryBonusModel.findById(id);
  if (!existing) {
    throw new AppError("Bonus record not found", 404);
  }
  await SalaryBonusModel.remove(id);
  return existing;
}

async function getLatestEmployeeRate(employeeId, executor = null) {
  const db = executor || getPool();
  const [rows] = await db.query(
    `SELECT * FROM salary_structures
     WHERE employee_id = ?
     ORDER BY salary_month DESC, id DESC
     LIMIT 1`,
    [Number(employeeId)]
  );
  const structure = rows[0] || null;
  if (!structure) {
    return { currentPerHourCharge: 0, latestStructure: null };
  }
  const workingDays = Number(structure.working_days_per_month || 26) || 26;
  const workingHours = Number(structure.working_hours_per_day || 8) || 8;
  const rawHour = Number(structure.per_hour_charge || 0);
  const rawDay = Number(structure.per_day_salary || 0);
  const basic = Number(structure.basic_salary || 0);
  const currentPerHourCharge =
    rawHour > 0
      ? rawHour
      : rawDay > 0
        ? round2(rawDay / workingHours)
        : round2(basic / (workingDays * workingHours));
  return { currentPerHourCharge, latestStructure: structure };
}

async function getIncrementHistory({ employeeId }) {
  await assertEmployeeExists(employeeId);
  const [{ currentPerHourCharge }, [rows]] = await Promise.all([
    getLatestEmployeeRate(employeeId),
    getPool().query(
      `SELECT * FROM salary_increments
       WHERE employee_id = ?
       ORDER BY increment_date DESC, id DESC`,
      [Number(employeeId)]
    )
  ]);

  const previousIncrements = rows.map((r) => ({
    id: String(r.id),
    effectiveMonth: r.effective_month,
    incrementDate: r.increment_date || "",
    previousRate: Number(r.previous_rate || 0),
    incrementAmount: Number(r.increment_amount || 0),
    newRate: Number(r.new_rate || 0),
    remarks: r.remarks || ""
  }));

  return {
    currentPerHourCharge,
    lastIncrement: previousIncrements[0] || null,
    previousIncrements
  };
}

async function listIncrements({
  effectiveMonth = "",
  department = "",
  search = "",
  limit = null,
  offset = 0,
  page = 1
} = {}) {
  const pool = getPool();
  let extraClause = null;
  let extraParam = null;
  const cleanMonth = String(effectiveMonth || "").trim();
  if (cleanMonth && cleanMonth !== "ALL") {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(cleanMonth)) {
      throw new AppError("A valid effective month (YYYY-MM) is required", 400);
    }
    extraClause = "si.effective_month = ?";
    extraParam = cleanMonth;
  }

  const { whereSql, params } = buildFilterClauses({
    search,
    department,
    extraClause,
    extraParam
  });

  const [summaryRows] = await pool.query(
    `SELECT COUNT(*) AS cnt, COALESCE(SUM(si.increment_amount), 0) AS total_increment
     FROM salary_increments si
     JOIN employees e ON e.id = si.employee_id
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
    `SELECT si.*, e.employee_code, e.name AS employee_name, e.department_name
     FROM salary_increments si
     JOIN employees e ON e.id = si.employee_id
     ${whereSql}
     ORDER BY si.increment_date DESC, si.id DESC ${limitSql}`,
    queryParams
  );

  const employeeIds = [...new Set(rows.map((r) => Number(r.employee_id)))];
  const allIncByEmp = new Map();
  if (employeeIds.length > 0) {
    const placeholders = employeeIds.map(() => "?").join(", ");
    const [allRows] = await pool.query(
      `SELECT * FROM salary_increments
       WHERE employee_id IN (${placeholders})
       ORDER BY increment_date DESC, id DESC`,
      employeeIds
    );
    for (const r of allRows) {
      const empKey = String(r.employee_id);
      if (!allIncByEmp.has(empKey)) allIncByEmp.set(empKey, []);
      allIncByEmp.get(empKey).push(r);
    }
  }

  const increments = rows.map((row) => {
    const empHistory = allIncByEmp.get(String(row.employee_id)) || [];
    const curIndex = empHistory.findIndex(
      (h) => Number(h.id) === Number(row.id)
    );
    const prevRow =
      curIndex >= 0 && empHistory[curIndex + 1]
        ? empHistory[curIndex + 1]
        : null;
    const lastIncrement = prevRow
      ? {
          id: String(prevRow.id),
          effectiveMonth: prevRow.effective_month,
          incrementDate: prevRow.increment_date || "",
          previousRate: Number(prevRow.previous_rate || 0),
          incrementAmount: Number(prevRow.increment_amount || 0),
          newRate: Number(prevRow.new_rate || 0),
          remarks: prevRow.remarks || ""
        }
      : null;
    return mapIncrementRow(row, lastIncrement);
  });

  const totalCount = Number(summaryRows[0]?.cnt || 0);
  return {
    increments,
    summary: {
      totalIncrements: totalCount,
      totalIncrementAmount: round2(summaryRows[0]?.total_increment || 0)
    },
    pagination: buildPaginationMeta(totalCount, { limit, page })
  };
}

async function createIncrement(body = {}, createdBy = null) {
  const employee = await assertEmployeeExists(
    body.employeeId ?? body.employee_id,
    body.department
  );

  const todayIso = getTodayIso();
  const effectiveMonth =
    String(body.effectiveMonth ?? body.effective_month ?? "").trim() ||
    todayIso.slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(effectiveMonth)) {
    throw new AppError("Effective month must be YYYY-MM", 400);
  }

  const incrementDate =
    String(body.incrementDate ?? body.increment_date ?? "").trim() ||
    (effectiveMonth === todayIso.slice(0, 7)
      ? todayIso
      : `${effectiveMonth}-01`);
  if (!isValidIsoDate(incrementDate)) {
    throw new AppError("Increment date must be YYYY-MM-DD", 400);
  }

  const rawInc = body.incrementAmount ?? body.increment_amount;
  if (rawInc === undefined || rawInc === null || String(rawInc).trim() === "") {
    throw new AppError("Increment amount is required", 400);
  }
  const incrementAmount = Number(rawInc);
  if (
    !Number.isFinite(incrementAmount) ||
    incrementAmount <= 0 ||
    incrementAmount > MAX_AMOUNT
  ) {
    throw new AppError("Increment amount must be greater than 0", 400);
  }

  const remarks = String(body.remarks || "")
    .trim()
    .slice(0, 255);

  const priorHistory = await getIncrementHistory({ employeeId: employee.id });
  const rawPrev = body.previousRate ?? body.previous_rate;
  const previousRate =
    rawPrev !== undefined && rawPrev !== null && String(rawPrev).trim() !== ""
      ? Number(rawPrev)
      : priorHistory.currentPerHourCharge;

  if (
    !Number.isFinite(previousRate) ||
    previousRate < 0 ||
    previousRate > MAX_AMOUNT
  ) {
    throw new AppError(
      "Previous per-hour rate must be a non-negative number",
      400
    );
  }
  const newRate = round2(previousRate + incrementAmount);

  let created;
  await withTransaction(async (conn) => {
    created = await SalaryIncrementModel.create(
      {
        employee_id: employee.id,
        effective_month: effectiveMonth,
        increment_date: incrementDate,
        previous_rate: round2(previousRate),
        increment_amount: round2(incrementAmount),
        new_rate: newRate,
        remarks,
        created_by: createdBy ? Number(createdBy) : null
      },
      conn
    );

    const existingForMonth = await SalaryStructureModel.findOne(
      { employee_id: employee.id, salary_month: effectiveMonth },
      conn
    );
    const { latestStructure } = await getLatestEmployeeRate(employee.id, conn);
    const workingDays =
      Number(
        existingForMonth?.workingDaysPerMonth ??
          latestStructure?.working_days_per_month ??
          26
      ) || 26;
    const workingHours =
      Number(
        existingForMonth?.workingHoursPerDay ??
          latestStructure?.working_hours_per_day ??
          8
      ) || 8;
    const newPerDay = round2(newRate * workingHours);
    const newBasic = round2(newPerDay * workingDays);

    if (existingForMonth) {
      await SalaryStructureModel.update(
        existingForMonth.id,
        {
          per_hour_charge: newRate,
          per_day_salary: newPerDay,
          basic_salary: newBasic,
          effective_date: incrementDate
        },
        conn
      );
    } else {
      await SalaryStructureModel.create(
        {
          employee_id: employee.id,
          salary_month: effectiveMonth,
          effective_date: incrementDate,
          salary_type: "Per Hour",
          basic_salary: newBasic,
          per_day_salary: newPerDay,
          per_hour_charge: newRate,
          working_days_per_month: workingDays,
          working_hours_per_day: workingHours,
          hra: Number(latestStructure?.hra || 0),
          allowances: Number(latestStructure?.allowances || 0),
          deductions: Number(latestStructure?.deductions || 0),
          medical_option: latestStructure?.medical_option || "No",
          medical_amount: Number(latestStructure?.medical_amount || 0),
          pf_amount: Number(latestStructure?.pf_amount || 0),
          status: "Active"
        },
        conn
      );
    }
  });

  return mapIncrementRow(
    {
      ...created,
      employee_id: created.employeeId,
      effective_month: created.effectiveMonth,
      increment_date: created.incrementDate,
      previous_rate: created.previousRate,
      increment_amount: created.incrementAmount,
      new_rate: created.newRate,
      employee_code: employee.employeeCode,
      employee_name: employee.name,
      department_name: employee.departmentName
    },
    priorHistory.lastIncrement
  );
}

async function deleteIncrement(id) {
  const existing = await SalaryIncrementModel.findById(id);
  if (!existing) {
    throw new AppError("Increment record not found", 404);
  }
  await SalaryIncrementModel.remove(id);
  return existing;
}

module.exports = {
  listBonuses,
  getBonusHistory,
  createBonus,
  deleteBonus,
  listIncrements,
  getIncrementHistory,
  createIncrement,
  deleteIncrement
};
