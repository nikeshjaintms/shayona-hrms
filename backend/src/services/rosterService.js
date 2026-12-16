const { withTransaction } = require("../config/db");
const EmployeeModel = require("../models/EmployeeModel");
const ShiftRosterModel = require("../models/ShiftRosterModel");
const { AppError } = require("../utils/AppError");

const DEFAULT_SHIFT_TYPE = "F";
const DEFAULT_SHIFT_NAME = "NA";
const CALENDAR_BUFFER_DAYS = 7;

function formatRosterEntry(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    employeeId: String(row.employeeId),
    date: row.rosterDate,
    shiftKey: row.shiftKey,
    shiftType: row.shiftType ?? DEFAULT_SHIFT_TYPE,
    shift1: row.shift1 ?? DEFAULT_SHIFT_NAME,
    note: row.note ?? "",
    updatedAt: row.updatedAt ?? null
  };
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

async function listRosters({ year, month, startDate, endDate, limit, offset }) {
  const { rangeStart, rangeEnd } = resolveDateRange({
    year,
    month,
    startDate,
    endDate
  });
  const where =
    rangeStart && rangeEnd
      ? { roster_date: { gte: rangeStart, lte: rangeEnd } }
      : {};

  const rows = await ShiftRosterModel.findAll({
    where,
    orderBy: "roster_date ASC",
    limit,
    offset
  });
  return rows.map(formatRosterEntry);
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
  upsertShiftDates,
  deleteRosterEntry
};
