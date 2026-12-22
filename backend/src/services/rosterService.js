const { getPool, withTransaction } = require("../config/db");
const EmployeeModel = require("../models/EmployeeModel");
const ShiftRosterModel = require("../models/ShiftRosterModel");
const { AppError } = require("../utils/AppError");
const { buildPaginationMeta } = require("../utils/pagination");

const DEFAULT_SHIFT_TYPE = "F";
const DEFAULT_SHIFT_NAME = "NA";
const CALENDAR_BUFFER_DAYS = 7;
const DAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function parseOrdinalArray(raw) {
  if (Array.isArray(raw)) {
    return raw.map(Number).filter((n) => Number.isInteger(n));
  }
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map(Number).filter((n) => Number.isInteger(n))
      : [];
  } catch {
    return [];
  }
}

function resolveBaseShiftKey(employee) {
  const shiftStr = String(employee.shift1 || "").toLowerCase();
  if (shiftStr.includes("morning")) return "morning";
  if (shiftStr.includes("general")) return "general";
  if (shiftStr.includes("afternoon")) return "afternoon";
  if (shiftStr.includes("night")) return "night";
  if (employee.shiftType === "G") return "general";
  return "fixed";
}

function enumerateIsoDates(startIso, endIso) {
  const dates = [];
  const cursor = new Date(`${startIso}T00:00:00Z`);
  const end = new Date(`${endIso}T00:00:00Z`);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function resolveEmployeeShiftForDate(
  employee,
  isoDate,
  override = null,
  hasAttendance = false,
  todayIso = getTodayIso()
) {
  if (override) {
    return {
      id: String(override.id),
      employeeId: String(employee.id),
      employeeCode: employee.employeeCode,
      employeeName: employee.name,
      departmentName: employee.departmentName,
      swipeCardNo: employee.swipeCardNo,
      date: isoDate,
      shiftKey: override.shiftKey,
      shiftType: override.shiftType || employee.shiftType || DEFAULT_SHIFT_TYPE,
      shift1: override.shift1 || employee.shift1 || DEFAULT_SHIFT_NAME,
      note: override.note || "",
      isOverride: true,
      updatedAt: override.updatedAt || null
    };
  }

  // Never derive shifts from future attendance punches
  if (!hasAttendance || isoDate > todayIso) {
    return null;
  }

  const dt = new Date(`${isoDate}T00:00:00Z`);
  const dayCode = DAY_CODES[dt.getUTCDay()];
  const dayOfMonth = dt.getUTCDate();

  let shiftKey;
  if (
    employee.weeklyOff1 === dayCode ||
    (employee.weeklyOff2 &&
      employee.weeklyOff2 !== "NONE" &&
      employee.weeklyOff2 === dayCode)
  ) {
    shiftKey = "off";
  } else if (dayCode === "SAT") {
    const satOrdinal = Math.ceil(dayOfMonth / 7);
    if (employee.saturdayOff.includes(satOrdinal)) {
      shiftKey = "off";
    } else if (employee.saturdayHalfDay.includes(satOrdinal)) {
      shiftKey = "half";
    } else {
      shiftKey = resolveBaseShiftKey(employee);
    }
  } else {
    shiftKey = resolveBaseShiftKey(employee);
  }

  return {
    id: `${employee.id}::${isoDate}`,
    employeeId: String(employee.id),
    employeeCode: employee.employeeCode,
    employeeName: employee.name,
    departmentName: employee.departmentName,
    swipeCardNo: employee.swipeCardNo,
    date: isoDate,
    shiftKey,
    shiftType: employee.shiftType || DEFAULT_SHIFT_TYPE,
    shift1: employee.shift1 || DEFAULT_SHIFT_NAME,
    note: "",
    isOverride: false,
    updatedAt: null
  };
}

function mapEmployeeScheduleRow(row) {
  return {
    id: String(row.id),
    employeeCode: row.employee_code,
    name: row.name,
    departmentName: row.department_name || "",
    swipeCardNo: row.swipe_card_no || "",
    status: row.status,
    joiningDateEnabled: Boolean(row.joining_date_enabled),
    joiningDate: row.joining_date || "",
    resignDateEnabled: Boolean(row.resign_date_enabled),
    resignDate: row.resign_date || "",
    shiftType: row.shift_type || DEFAULT_SHIFT_TYPE,
    shift1: row.shift1 || DEFAULT_SHIFT_NAME,
    weeklyOff1: row.weekly_off1 || "SUN",
    weeklyOff2: row.weekly_off2 || "SUN",
    saturdayOff: parseOrdinalArray(row.saturday_off),
    saturdayHalfDay: parseOrdinalArray(row.saturday_half_day)
  };
}

function formatRosterEntry(row) {
  if (!row) return null;
  const entry = {
    id: String(row.id),
    employeeId: String(row.employeeId ?? row.employee_id),
    date: row.rosterDate ?? row.roster_date,
    shiftKey: row.shiftKey ?? row.shift_key,
    shiftType: row.shiftType ?? row.shift_type ?? DEFAULT_SHIFT_TYPE,
    shift1: row.shift1 ?? DEFAULT_SHIFT_NAME,
    note: row.note ?? "",
    isOverride: true,
    updatedAt: row.updatedAt ?? row.updated_at ?? null
  };

  if (row.employee_code !== undefined) {
    entry.employeeCode = row.employee_code;
  }
  if (row.employee_name !== undefined) {
    entry.employeeName = row.employee_name;
  }
  if (row.department_name !== undefined) {
    entry.departmentName = row.department_name;
  }
  if (row.swipe_card_no !== undefined) {
    entry.swipeCardNo = row.swipe_card_no;
  }
  return entry;
}

function resolveDateRange({ year, month, startDate, endDate }) {
  if (startDate && endDate) {
    return { rangeStart: startDate, rangeEnd: endDate };
  }

  const y = Number(year);
  const m = Number(month);
  if (Number.isInteger(y) && Number.isInteger(m) && m >= 1 && m <= 12) {
    const first = new Date(Date.UTC(y, m - 1, 1));
    const last = new Date(Date.UTC(y, m, 0));
    first.setUTCDate(first.getUTCDate() - CALENDAR_BUFFER_DAYS);
    last.setUTCDate(last.getUTCDate() + CALENDAR_BUFFER_DAYS);
    return {
      rangeStart: first.toISOString().slice(0, 10),
      rangeEnd: last.toISOString().slice(0, 10)
    };
  }

  return { rangeStart: null, rangeEnd: null };
}

function resolveStrictMonthRange(year, month) {
  const y = Number(year);
  const m = Number(month);
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
    throw new AppError("Valid year and month are required", 400);
  }
  const first = new Date(Date.UTC(y, m - 1, 1));
  const last = new Date(Date.UTC(y, m, 0));
  return {
    rangeStart: first.toISOString().slice(0, 10),
    rangeEnd: last.toISOString().slice(0, 10)
  };
}

function buildRosterEmployeeFilters({
  search = "",
  department = "",
  employeeId = ""
}) {
  const clauses = [];
  const params = [];

  if (department && department !== "ALL") {
    clauses.push("e.department_name = ?");
    params.push(String(department).trim());
  }

  if (employeeId && employeeId !== "ALL") {
    const numEmpId = Number(employeeId);
    if (!Number.isInteger(numEmpId) || numEmpId <= 0) {
      throw new AppError("Invalid employeeId", 400);
    }
    clauses.push("e.id = ?");
    params.push(numEmpId);
  }

  const term = String(search || "")
    .trim()
    .toLowerCase();
  if (term) {
    const like = `%${term}%`;
    clauses.push(
      "(LOWER(e.employee_code) LIKE ? OR LOWER(e.name) LIKE ? OR LOWER(e.department_name) LIKE ? OR LOWER(e.swipe_card_no) LIKE ?)"
    );
    params.push(like, like, like, like);
  }

  return { clauses, params };
}

function buildRangeEligibilityCondition(
  rangeStart,
  rangeEnd,
  todayIso = getTodayIso()
) {
  const attendanceEnd = rangeEnd > todayIso ? todayIso : rangeEnd;
  const hasEligibleAttendanceWindow = rangeStart <= attendanceEnd;

  if (!hasEligibleAttendanceWindow) {
    return {
      sql: `EXISTS (
        SELECT 1 FROM shift_rosters sr_any
        WHERE sr_any.employee_id = e.id
          AND sr_any.roster_date >= ?
          AND sr_any.roster_date <= ?
      )`,
      params: [rangeStart, rangeEnd]
    };
  }

  return {
    sql: `(
      EXISTS (
        SELECT 1 FROM attendance_punches ap
        WHERE ap.employee_id = e.id
          AND ap.punch_at >= ?
          AND ap.punch_at <= ?
      )
      OR EXISTS (
        SELECT 1 FROM shift_rosters sr_any
        WHERE sr_any.employee_id = e.id
          AND sr_any.roster_date >= ?
          AND sr_any.roster_date <= ?
      )
    )`,
    params: [
      `${rangeStart} 00:00:00`,
      `${attendanceEnd} 23:59:59`,
      rangeStart,
      rangeEnd
    ]
  };
}

async function listRosters({
  year,
  month,
  startDate,
  endDate,
  department = "",
  employeeId = "",
  limit,
  offset
}) {
  const { rangeStart, rangeEnd } = resolveDateRange({
    year,
    month,
    startDate,
    endDate
  });
  const clauses = [];
  const params = [];

  if (rangeStart && rangeEnd) {
    clauses.push("sr.roster_date >= ? AND sr.roster_date <= ?");
    params.push(rangeStart, rangeEnd);
  }

  const empFilters = buildRosterEmployeeFilters({ department, employeeId });
  clauses.push(...empFilters.clauses);
  params.push(...empFilters.params);

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const hasLimit = Number.isInteger(Number(limit)) && Number(limit) > 0;
  const limitSql = hasLimit ? "LIMIT ? OFFSET ?" : "";
  if (hasLimit) {
    params.push(Number(limit), Number(offset || 0));
  }

  const [rows] = await getPool().query(
    `SELECT sr.id, sr.employee_id, sr.roster_date, sr.shift_key, sr.shift_type,
      sr.shift1, sr.note, sr.updated_at,
      e.employee_code, e.name AS employee_name, e.department_name, e.swipe_card_no
    FROM shift_rosters sr
    INNER JOIN employees e ON e.id = sr.employee_id
    ${whereSql}
    ORDER BY sr.roster_date ASC, e.name ASC, sr.id ASC
    ${limitSql}`,
    params
  );

  return rows.map(formatRosterEntry);
}

async function fetchOverridesMapForEmployees(
  employeeIds,
  rangeStart,
  rangeEnd
) {
  const overrideMap = new Map();
  if (employeeIds.length === 0) return overrideMap;

  const placeholders = employeeIds.map(() => "?").join(", ");
  const [overrideRows] = await getPool().query(
    `SELECT id, employee_id, roster_date, shift_key, shift_type, shift1, note, updated_at
    FROM shift_rosters
    WHERE roster_date >= ? AND roster_date <= ?
      AND employee_id IN (${placeholders})
    ORDER BY roster_date ASC, id ASC`,
    [rangeStart, rangeEnd, ...employeeIds]
  );

  for (const row of overrideRows) {
    const entry = formatRosterEntry(row);
    overrideMap.set(`${entry.employeeId}::${entry.date}`, entry);
  }
  return overrideMap;
}

async function fetchAttendanceSetForEmployees(
  employeeIds,
  rangeStart,
  rangeEnd,
  todayIso = getTodayIso()
) {
  const attendanceSet = new Set();
  const attendanceEnd = rangeEnd > todayIso ? todayIso : rangeEnd;
  if (employeeIds.length === 0 || rangeStart > attendanceEnd) {
    return attendanceSet;
  }

  const placeholders = employeeIds.map(() => "?").join(", ");
  const [rows] = await getPool().query(
    `SELECT DISTINCT employee_id, DATE_FORMAT(punch_at, '%Y-%m-%d') AS punch_date
    FROM attendance_punches
    WHERE punch_at >= ? AND punch_at <= ?
      AND employee_id IN (${placeholders})`,
    [`${rangeStart} 00:00:00`, `${attendanceEnd} 23:59:59`, ...employeeIds]
  );

  for (const row of rows) {
    attendanceSet.add(`${row.employee_id}::${row.punch_date}`);
  }
  return attendanceSet;
}

async function listRosterCalendar({
  year,
  month,
  department = "",
  employeeId = ""
}) {
  const { rangeStart, rangeEnd } = resolveDateRange({ year, month });
  if (!rangeStart || !rangeEnd) {
    throw new AppError("Valid year and month are required", 400);
  }

  const todayIso = getTodayIso();
  const eligibility = buildRangeEligibilityCondition(
    rangeStart,
    rangeEnd,
    todayIso
  );
  const empFilters = buildRosterEmployeeFilters({ department, employeeId });
  const clauses = [eligibility.sql, ...empFilters.clauses];
  const params = [...eligibility.params, ...empFilters.params];

  const [employeeRows] = await getPool().query(
    `SELECT e.id, e.employee_code, e.name, e.department_name, e.swipe_card_no,
      e.status, e.joining_date_enabled, e.joining_date,
      e.resign_date_enabled, e.resign_date,
      e.shift_type, e.shift1, e.weekly_off1, e.weekly_off2,
      e.saturday_off, e.saturday_half_day
    FROM employees e
    WHERE ${clauses.join(" AND ")}
    ORDER BY e.employee_code ASC, e.id ASC`,
    params
  );

  const employees = employeeRows.map(mapEmployeeScheduleRow);
  if (employees.length === 0) return [];

  const employeeIds = employees.map((emp) => Number(emp.id));
  const [overrideMap, attendanceSet] = await Promise.all([
    fetchOverridesMapForEmployees(employeeIds, rangeStart, rangeEnd),
    fetchAttendanceSetForEmployees(employeeIds, rangeStart, rangeEnd, todayIso)
  ]);
  const dates = enumerateIsoDates(rangeStart, rangeEnd);
  const rosters = [];

  for (const isoDate of dates) {
    for (const emp of employees) {
      const key = `${emp.id}::${isoDate}`;
      const override = overrideMap.get(key) || null;
      const hasAttendance = attendanceSet.has(key);
      const resolved = resolveEmployeeShiftForDate(
        emp,
        isoDate,
        override,
        hasAttendance,
        todayIso
      );
      if (resolved) {
        rosters.push(resolved);
      }
    }
  }

  return rosters;
}

async function listRosterMatrix({
  year,
  month,
  search = "",
  department = "",
  employeeId = "",
  limit = null,
  offset = 0,
  page = 1
}) {
  const { rangeStart, rangeEnd } = resolveStrictMonthRange(year, month);
  const todayIso = getTodayIso();
  const eligibility = buildRangeEligibilityCondition(
    rangeStart,
    rangeEnd,
    todayIso
  );
  const empFilters = buildRosterEmployeeFilters({
    search,
    department,
    employeeId
  });
  const clauses = [eligibility.sql, ...empFilters.clauses];
  const params = [...eligibility.params, ...empFilters.params];

  const whereSql = `WHERE ${clauses.join(" AND ")}`;
  const hasLimit = Number.isInteger(Number(limit)) && Number(limit) > 0;
  const empParams = hasLimit
    ? [...params, Number(limit), Number(offset || 0)]
    : params;
  const pool = getPool();

  const [[employeeRows], [countRows]] = await Promise.all([
    pool.query(
      `SELECT e.id, e.employee_code, e.name, e.department_name, e.swipe_card_no,
        e.status, e.joining_date_enabled, e.joining_date,
        e.resign_date_enabled, e.resign_date,
        e.shift_type, e.shift1, e.weekly_off1, e.weekly_off2,
        e.saturday_off, e.saturday_half_day
      FROM employees e
      ${whereSql}
      ORDER BY e.employee_code ASC, e.id ASC
      ${hasLimit ? "LIMIT ? OFFSET ?" : ""}`,
      empParams
    ),
    pool.query(
      `SELECT COUNT(*) AS total
      FROM employees e
      ${whereSql}`,
      params
    )
  ]);

  const total = Number(countRows[0]?.total || 0);
  const employees = employeeRows.map(mapEmployeeScheduleRow);

  if (employees.length === 0) {
    return {
      employees: [],
      rosters: [],
      pagination: buildPaginationMeta(total, { limit, page })
    };
  }

  const employeeIds = employees.map((emp) => Number(emp.id));
  const [overrideMap, attendanceSet] = await Promise.all([
    fetchOverridesMapForEmployees(employeeIds, rangeStart, rangeEnd),
    fetchAttendanceSetForEmployees(employeeIds, rangeStart, rangeEnd, todayIso)
  ]);
  const dates = enumerateIsoDates(rangeStart, rangeEnd);
  const rosters = [];

  for (const emp of employees) {
    for (const isoDate of dates) {
      const key = `${emp.id}::${isoDate}`;
      const override = overrideMap.get(key) || null;
      const hasAttendance = attendanceSet.has(key);
      const resolved = resolveEmployeeShiftForDate(
        emp,
        isoDate,
        override,
        hasAttendance,
        todayIso
      );
      if (resolved) {
        rosters.push(resolved);
      }
    }
  }

  return {
    employees: employees.map((emp) => ({
      id: emp.id,
      employeeCode: emp.employeeCode,
      name: emp.name,
      departmentName: emp.departmentName,
      swipeCardNo: emp.swipeCardNo
    })),
    rosters,
    pagination: buildPaginationMeta(total, { limit, page })
  };
}

async function upsertShiftDates({
  employeeId,
  targetDates,
  shiftKey,
  shiftType,
  shift1,
  note
}) {
  const numericEmpId = Number(employeeId);

  return withTransaction(async (conn) => {
    const empExists = await EmployeeModel.exists(numericEmpId, conn);
    if (!empExists) {
      throw new AppError("Selected employee not found", 404);
    }

    const savedEntries = [];
    for (const date of targetDates) {
      const existing = await ShiftRosterModel.findOne(
        { employee_id: numericEmpId, roster_date: date },
        conn
      );

      const fieldsPayload = {
        shiftKey,
        shiftType,
        shift1,
        note
      };

      const saved = existing
        ? await ShiftRosterModel.update(existing.id, fieldsPayload, conn)
        : await ShiftRosterModel.create(
            {
              employeeId: numericEmpId,
              rosterDate: date,
              ...fieldsPayload
            },
            conn
          );

      if (saved) savedEntries.push(formatRosterEntry(saved));
    }

    return savedEntries;
  });
}

async function deleteRosterEntry({ id, employeeId, date }) {
  let deleted = null;

  if (id) {
    deleted = await ShiftRosterModel.remove(id);
  } else {
    const empId = Number(employeeId);
    const isoDate = String(date || "").trim();
    if (
      !Number.isInteger(empId) ||
      empId <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)
    ) {
      throw new AppError(
        "Valid roster id or employeeId and date are required",
        400
      );
    }

    const match = await ShiftRosterModel.findOne({
      employee_id: empId,
      roster_date: isoDate
    });
    if (match) {
      deleted = await ShiftRosterModel.remove(match.id);
    }
  }

  if (!deleted) {
    throw new AppError("Roster entry not found", 404);
  }
  return formatRosterEntry(deleted);
}

module.exports = {
  listRosters,
  listRosterCalendar,
  listRosterMatrix,
  upsertShiftDates,
  deleteRosterEntry
};
