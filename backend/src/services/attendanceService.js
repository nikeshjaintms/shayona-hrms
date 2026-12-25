const { getPool, withTransaction } = require("../config/db");
const ExcelJS = require("exceljs");
const { AppError } = require("../utils/AppError");
const { buildPaginationMeta } = require("../utils/pagination");
const { parseCsv, parsePunchDateTime } = require("../utils/attendanceCsv");
const authService = require("./authService");

const IDENTIFIER_COLUMNS = {
  employeeCode: "employee_code",
  swipeCardNo: "swipe_card_no"
};
const DATE_FORMATS = new Set(["YMD", "DMY", "MDY"]);
const MAX_REPORTED_ERRORS = 50;
const INSERT_BATCH_SIZE = 500;
const MAX_WORKBOOK_ROWS = 20000;
const MAX_MANUAL_PUNCH_PAIRS = 50;

function normalizeLookupValue(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function addError(errors, rowNumber, message) {
  if (errors.length < MAX_REPORTED_ERRORS) {
    errors.push({ rowNumber, message });
  }
}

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

function normalizeManualTime(value, label) {
  if (value === undefined || value === null || value === "") return null;
  const match = String(value).match(
    /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/
  );
  if (!match) {
    throw new AppError(`${label} must be a valid 24-hour time`, 400);
  }
  return `${match[1]}:${match[2]}:${match[3] || "00"}`;
}

function nextIsoDate(date) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

async function insertUniquePunches(punches, recordedBy, source) {
  let inserted = 0;
  let duplicates = 0;
  await withTransaction(async (connection) => {
    for (let start = 0; start < punches.length; start += INSERT_BATCH_SIZE) {
      const batch = punches.slice(start, start + INSERT_BATCH_SIZE);
      const lookupValues = [];
      const lookupTuples = batch
        .map(({ employeeId, punchAt }) => {
          lookupValues.push(employeeId, punchAt);
          return "(?, ?)";
        })
        .join(", ");
      const [existingRows] = await connection.query(
        `SELECT employee_id, DATE_FORMAT(punch_at, '%Y-%m-%d %H:%i:%s') AS punch_at FROM attendance_punches WHERE (employee_id, punch_at) IN (${lookupTuples}) FOR UPDATE`,
        lookupValues
      );
      const existingPunches = new Set(
        existingRows.map((row) => `${Number(row.employee_id)}|${row.punch_at}`)
      );
      const newPunches = batch.filter(
        ({ employeeId, punchAt }) =>
          !existingPunches.has(`${employeeId}|${punchAt}`)
      );
      duplicates += batch.length - newPunches.length;
      if (newPunches.length === 0) continue;

      const values = [];
      const placeholders = newPunches
        .map(({ employeeId, punchAt }) => {
          values.push(employeeId, punchAt, source, recordedBy);
          return "(?, ?, ?, ?)";
        })
        .join(", ");
      await connection.query(
        `INSERT INTO attendance_punches (employee_id, punch_at, source, imported_by) VALUES ${placeholders}`,
        values
      );
      inserted += newPunches.length;
    }
  });
  return { inserted, duplicates };
}

async function importPunches({
  csv,
  employeeColumn,
  timestampColumn,
  identifierType,
  dateFormat,
  importedBy
}) {
  const identifierField = IDENTIFIER_COLUMNS[identifierType];
  if (!identifierField) {
    throw new AppError("Choose a valid employee identifier type", 400);
  }
  if (!DATE_FORMATS.has(dateFormat)) {
    throw new AppError("Choose a valid timestamp date format", 400);
  }

  const { headers, records } = parseCsv(csv);
  const employeeIndex = headers.indexOf(String(employeeColumn || "").trim());
  const timestampIndex = headers.indexOf(String(timestampColumn || "").trim());
  if (employeeIndex < 0 || timestampIndex < 0) {
    throw new AppError(
      "Choose employee ID and timestamp columns from the CSV",
      400
    );
  }
  if (employeeIndex === timestampIndex) {
    throw new AppError(
      "Employee ID and timestamp must use different columns",
      400
    );
  }

  const [employeeRows] = await getPool().query(
    `SELECT id, \`${identifierField}\` AS identifier FROM employees WHERE \`${identifierField}\` <> ''`
  );
  const employeesByIdentifier = new Map();
  const duplicateIdentifiers = new Set();
  for (const employee of employeeRows) {
    const key = normalizeLookupValue(employee.identifier);
    if (!key) continue;
    if (employeesByIdentifier.has(key)) duplicateIdentifiers.add(key);
    else employeesByIdentifier.set(key, Number(employee.id));
  }

  let skipped = 0;
  let duplicatesInFile = 0;
  let errorCount = 0;
  const errors = [];
  const punches = [];
  const seenPunches = new Set();

  for (const record of records) {
    const identifier = normalizeLookupValue(record.values[employeeIndex]);
    const matchedEmployeeId = employeesByIdentifier.get(identifier);
    const punchAt = parsePunchDateTime(
      record.values[timestampIndex],
      dateFormat
    );
    let error = "";

    if (!identifier) error = "Employee identifier is empty";
    else if (duplicateIdentifiers.has(identifier)) {
      error = "Employee identifier matches more than one employee";
    } else if (!matchedEmployeeId) error = "Employee identifier was not found";
    else if (!punchAt)
      error = "Timestamp does not match the selected date format";

    if (error) {
      skipped += 1;
      errorCount += 1;
      addError(errors, record.rowNumber, error);
      continue;
    }

    const punchKey = `${matchedEmployeeId}|${punchAt}`;
    if (seenPunches.has(punchKey)) {
      duplicatesInFile += 1;
      continue;
    }
    seenPunches.add(punchKey);
    punches.push({ employeeId: matchedEmployeeId, punchAt });
  }

  const { inserted, duplicates: duplicatesInDatabase } =
    await insertUniquePunches(punches, importedBy, "device");
  return {
    imported: inserted,
    duplicates: duplicatesInFile + duplicatesInDatabase,
    skipped,
    errorCount,
    errors,
    errorsTruncated: errorCount > errors.length
  };
}

function workbookCellValue(value) {
  if (value && typeof value === "object" && "result" in value) {
    return value.result;
  }
  return value;
}

function parseWorkbookDate(value) {
  const cellValue = workbookCellValue(value);
  let date;
  if (cellValue instanceof Date) {
    date = cellValue.toISOString().slice(0, 10);
  } else if (typeof cellValue === "number" && Number.isFinite(cellValue)) {
    const serialDay = Math.floor(cellValue);
    date = new Date(Date.UTC(1899, 11, 30) + serialDay * 86400000)
      .toISOString()
      .slice(0, 10);
  } else {
    const text = String(cellValue || "").trim();
    const isoDateTime = text.match(/^(\d{4}-\d{2}-\d{2})(?:[T\s].*)?$/);
    if (isoDateTime) {
      date = isoDateTime[1];
    } else {
      const ddMmYyyy = text.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
      if (ddMmYyyy) {
        date = `${ddMmYyyy[3]}-${ddMmYyyy[2].padStart(2, "0")}-${ddMmYyyy[1].padStart(2, "0")}`;
      } else {
        date = text;
      }
    }
  }
  return validateIsoDate(date) ? date : null;
}

function parseWorkbookTime(value) {
  const cellValue = workbookCellValue(value);
  if (cellValue === undefined || cellValue === null || cellValue === "") {
    return null;
  }

  if (cellValue instanceof Date) {
    return `${String(cellValue.getUTCHours()).padStart(2, "0")}:${String(
      cellValue.getUTCMinutes()
    ).padStart(2, "0")}:${String(cellValue.getUTCSeconds()).padStart(2, "0")}`;
  }

  if (typeof cellValue === "number" && Number.isFinite(cellValue)) {
    if (cellValue < 0) return null;
    const seconds = Math.round((cellValue % 1) * 86400) % 86400;
    return `${String(Math.floor(seconds / 3600)).padStart(2, "0")}:${String(
      Math.floor((seconds % 3600) / 60)
    ).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }

  const text = String(cellValue).trim();
  const twelveHourMatch = text.match(
    /^([01]?\d):([0-5]\d)(?::([0-5]\d))?\s*([AaPp][Mm])$/
  );
  if (twelveHourMatch) {
    let hour = Number(twelveHourMatch[1]);
    const period = twelveHourMatch[4].toUpperCase();
    if (period === "AM") hour = hour === 12 ? 0 : hour;
    else hour = hour === 12 ? hour : hour + 12;
    if (hour > 23) return null;
    return `${String(hour).padStart(2, "0")}:${twelveHourMatch[2]}:${twelveHourMatch[3] || "00"}`;
  }
  const match = text.match(/^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/);
  if (!match) return null;
  return `${match[1].padStart(2, "0")}:${match[2]}:${match[3] || "00"}`;
}

function addDaysToIsoDate(date, days) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

async function importAttendanceWorkbook({ buffer, importedBy }) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
    throw new AppError("Choose a non-empty Excel attendance workbook", 400);
  }
  if (buffer.subarray(0, 2).toString("ascii") !== "PK") {
    throw new AppError("Choose a valid .xlsx attendance workbook", 400);
  }

  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new AppError(
      "Unable to open the Excel workbook. Download a fresh attendance workbook and try again.",
      400
    );
  }

  const worksheet = workbook.getWorksheet("Attendance");
  if (!worksheet || worksheet.rowCount < 2) {
    throw new AppError(
      "Workbook must contain an Attendance sheet with employee rows",
      400
    );
  }
  if (worksheet.rowCount - 1 > MAX_WORKBOOK_ROWS) {
    throw new AppError(
      `Workbook cannot contain more than ${MAX_WORKBOOK_ROWS} employee rows`,
      400
    );
  }

  const header = worksheet.getRow(1);
  const columns = new Map();
  for (let column = 1; column <= header.cellCount; column += 1) {
    const value = String(workbookCellValue(header.getCell(column).value) || "")
      .trim()
      .toLowerCase();
    if (!value) continue;
    if (columns.has(value)) {
      throw new AppError("Workbook column headers must be unique", 400);
    }
    columns.set(value, column);
  }

  const requiredHeaders = [
    "date",
    "employee code",
    ...Array.from({ length: 4 }, (_, index) => {
      const number = index + 1;
      return [`punch in ${number}`, `punch out ${number}`];
    }).flat()
  ];
  const missingHeaders = requiredHeaders.filter((name) => !columns.has(name));
  if (missingHeaders.length > 0) {
    throw new AppError(
      "Workbook columns do not match the attendance template. Download a fresh template and try again.",
      400
    );
  }

  const [employeeRows] = await getPool().query(
    "SELECT id, employee_code FROM employees WHERE employee_code <> ''"
  );
  const employeesByCode = new Map();
  const duplicateCodes = new Set();
  for (const employee of employeeRows) {
    const key = normalizeLookupValue(employee.employee_code);
    if (!key) continue;
    if (employeesByCode.has(key)) duplicateCodes.add(key);
    else employeesByCode.set(key, Number(employee.id));
  }

  let skipped = 0;
  let duplicatesInFile = 0;
  let errorCount = 0;
  const errors = [];
  const punches = [];
  const seenPunches = new Set();
  const dateColumn = columns.get("date");
  const employeeColumn = columns.get("employee code");
  const punchColumns = Array.from({ length: 4 }, (_, index) => {
    const number = index + 1;
    return [
      columns.get(`punch in ${number}`),
      columns.get(`punch out ${number}`)
    ];
  }).flat();

  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const code = String(
      workbookCellValue(row.getCell(employeeColumn).value) || ""
    ).trim();
    const punchValues = punchColumns.map((column) =>
      workbookCellValue(row.getCell(column).value)
    );
    if (
      !code &&
      punchValues.every(
        (value) => value === undefined || value === null || value === ""
      )
    ) {
      continue;
    }
    if (
      punchValues.every(
        (value) => value === undefined || value === null || value === ""
      )
    ) {
      if (code) {
        skipped += 1;
        errorCount += 1;
        addError(errors, rowNumber, "No punch times entered");
      }
      continue;
    }

    const employeeKey = normalizeLookupValue(code);
    const employeeId = employeesByCode.get(employeeKey);
    const date = parseWorkbookDate(row.getCell(dateColumn).value);
    let error = "";
    if (!employeeKey) error = "Employee code is empty";
    else if (duplicateCodes.has(employeeKey)) {
      error = "Employee code matches more than one employee";
    } else if (!employeeId) error = "Employee code was not found";
    else if (!date) error = "Attendance date is invalid";

    const times = [];
    if (!error) {
      for (const value of punchValues) {
        if (value === undefined || value === null || value === "") {
          times.push(null);
          continue;
        }
        const time = parseWorkbookTime(value);
        if (!time) {
          error = "Punch time must be a valid Excel time";
          break;
        }
        times.push(time);
      }
    }

    if (error) {
      skipped += 1;
      errorCount += 1;
      addError(errors, rowNumber, error);
      continue;
    }

    let dayOffset = 0;
    let previousTime = null;
    for (const time of times) {
      if (!time) continue;
      if (previousTime && time < previousTime) dayOffset += 1;
      previousTime = time;
      const punchAt = `${addDaysToIsoDate(date, dayOffset)} ${time}`;
      const punchKey = `${employeeId}|${punchAt}`;
      if (seenPunches.has(punchKey)) {
        duplicatesInFile += 1;
        continue;
      }
      seenPunches.add(punchKey);
      punches.push({ employeeId, punchAt });
    }
  }

  const { inserted, duplicates: duplicatesInDatabase } =
    punches.length > 0
      ? await insertUniquePunches(punches, importedBy, "excel")
      : { inserted: 0, duplicates: 0 };
  return {
    imported: inserted,
    duplicates: duplicatesInFile + duplicatesInDatabase,
    skipped,
    errorCount,
    errors,
    errorsTruncated: errorCount > errors.length
  };
}

async function createManualPunches({
  employeeId,
  date,
  checkIn,
  checkOut,
  punchPairs,
  checkOutNextDay = false,
  recordedBy
}) {
  const numericEmployeeId = Number(employeeId);
  if (!Number.isInteger(numericEmployeeId) || numericEmployeeId <= 0) {
    throw new AppError("Choose a valid employee", 400);
  }
  if (!validateIsoDate(date)) {
    throw new AppError("A valid attendance date is required (YYYY-MM-DD)", 400);
  }

  const rawPairs =
    punchPairs === undefined ? [{ checkIn, checkOut }] : punchPairs;
  if (
    !Array.isArray(rawPairs) ||
    rawPairs.length === 0 ||
    rawPairs.length > MAX_MANUAL_PUNCH_PAIRS
  ) {
    throw new AppError(
      `Enter between 1 and ${MAX_MANUAL_PUNCH_PAIRS} punch pairs`,
      400
    );
  }
  const normalizedPairs = rawPairs.map((pair, index) => {
    if (!pair || typeof pair !== "object" || Array.isArray(pair)) {
      throw new AppError(`Punch pair ${index + 1} is invalid`, 400);
    }
    return {
      checkIn: normalizeManualTime(
        pair.checkIn,
        `Punch ${index + 1} check-in time`
      ),
      checkOut: normalizeManualTime(
        pair.checkOut,
        `Punch ${index + 1} check-out time`
      )
    };
  });
  const isCheckOutNextDay =
    checkOutNextDay === true || checkOutNextDay === "true";
  const lastPopulatedPairIndex = normalizedPairs.reduce(
    (lastIndex, pair, index) =>
      pair.checkIn || pair.checkOut ? index : lastIndex,
    -1
  );
  if (lastPopulatedPairIndex === -1) {
    throw new AppError("Enter a check-in time, check-out time, or both", 400);
  }
  const finalPair = normalizedPairs[lastPopulatedPairIndex];
  if (isCheckOutNextDay && (!finalPair.checkIn || !finalPair.checkOut)) {
    throw new AppError(
      "Overnight check-out requires both check-in and check-out times",
      400
    );
  }

  const employeeExists = await getPool().query(
    "SELECT id FROM employees WHERE id = ? LIMIT 1",
    [numericEmployeeId]
  );
  if (employeeExists[0].length === 0) {
    throw new AppError("Selected employee not found", 404);
  }

  const punches = [];
  let previousTime = null;
  for (let index = 0; index < normalizedPairs.length; index += 1) {
    const pair = normalizedPairs[index];
    if (pair.checkIn) {
      if (previousTime && pair.checkIn <= previousTime) {
        throw new AppError("Punch times must be in chronological order", 400);
      }
      punches.push({
        employeeId: numericEmployeeId,
        punchAt: `${date} ${pair.checkIn}`
      });
      previousTime = pair.checkIn;
    }
    if (!pair.checkOut) continue;

    const isFinalOvernightCheckout =
      isCheckOutNextDay && index === lastPopulatedPairIndex;
    if (
      pair.checkIn &&
      pair.checkOut <= pair.checkIn &&
      !isFinalOvernightCheckout
    ) {
      throw new AppError(
        "Check-out must be later than check-in; use overnight check-out if needed",
        400
      );
    }
    if (
      previousTime &&
      pair.checkOut <= previousTime &&
      !isFinalOvernightCheckout
    ) {
      throw new AppError("Punch times must be in chronological order", 400);
    }
    const checkoutDate = isFinalOvernightCheckout ? nextIsoDate(date) : date;
    punches.push({
      employeeId: numericEmployeeId,
      punchAt: `${checkoutDate} ${pair.checkOut}`
    });
    previousTime = pair.checkOut;
  }

  const result = await insertUniquePunches(punches, recordedBy, "manual");
  return {
    created: result.inserted,
    duplicates: result.duplicates
  };
}

async function listAttendancePunches({ employeeId, date }) {
  const numericEmployeeId = Number(employeeId);
  if (!Number.isInteger(numericEmployeeId) || numericEmployeeId <= 0) {
    throw new AppError("Choose a valid employee", 400);
  }
  if (!validateIsoDate(date)) {
    throw new AppError("A valid attendance date is required (YYYY-MM-DD)", 400);
  }

  const pool = getPool();
  const [employeeRows] = await pool.query(
    "SELECT id, employee_code, name FROM employees WHERE id = ? LIMIT 1",
    [numericEmployeeId]
  );
  if (employeeRows.length === 0) {
    throw new AppError("Selected employee not found", 404);
  }

  const [rows] = await pool.query(
    `SELECT id, DATE_FORMAT(punch_at, '%Y-%m-%d') AS punch_date,
      DATE_FORMAT(punch_at, '%H:%i:%s') AS punch_time, source
    FROM attendance_punches
    WHERE employee_id = ? AND punch_at >= ? AND punch_at < ?
    ORDER BY punch_at ASC, id ASC`,
    [numericEmployeeId, `${date} 00:00:00`, `${nextIsoDate(date)} 00:00:00`]
  );

  return {
    employee: {
      id: String(employeeRows[0].id),
      employeeCode: employeeRows[0].employee_code,
      name: employeeRows[0].name
    },
    punches: rows.map((row) => ({
      id: String(row.id),
      date: row.punch_date,
      time: row.punch_time,
      source: row.source
    }))
  };
}

async function updateAttendancePunch({ punchId, date, time }) {
  const numericPunchId = Number(punchId);
  if (!Number.isInteger(numericPunchId) || numericPunchId <= 0) {
    throw new AppError("Choose a valid attendance punch", 400);
  }
  if (!validateIsoDate(date)) {
    throw new AppError("A valid attendance date is required (YYYY-MM-DD)", 400);
  }
  const punchTime = normalizeManualTime(time, "Punch time");
  if (!punchTime) {
    throw new AppError("A punch time is required", 400);
  }

  await withTransaction(async (connection) => {
    const [existingRows] = await connection.query(
      "SELECT id FROM attendance_punches WHERE id = ? FOR UPDATE",
      [numericPunchId]
    );
    if (existingRows.length === 0) {
      throw new AppError("Attendance punch not found", 404);
    }

    await connection.query(
      "UPDATE attendance_punches SET punch_at = ? WHERE id = ?",
      [`${date} ${punchTime}`, numericPunchId]
    );
  });
  return { updated: true };
}

async function deleteAttendancePunch(punchId) {
  const numericPunchId = Number(punchId);
  if (!Number.isInteger(numericPunchId) || numericPunchId <= 0) {
    throw new AppError("Choose a valid attendance punch", 400);
  }

  const [result] = await getPool().query(
    "DELETE FROM attendance_punches WHERE id = ?",
    [numericPunchId]
  );
  if (result.affectedRows === 0) {
    throw new AppError("Attendance punch not found", 404);
  }
  return { deleted: true };
}

async function deleteAttendancePunchPair({ punchInId, punchOutId }) {
  const numericPunchInId = Number(punchInId);
  const numericPunchOutId = Number(punchOutId);
  if (
    !Number.isInteger(numericPunchInId) ||
    numericPunchInId <= 0 ||
    !Number.isInteger(numericPunchOutId) ||
    numericPunchOutId <= 0 ||
    numericPunchInId === numericPunchOutId
  ) {
    throw new AppError("Choose a valid punch-in and punch-out pair", 400);
  }

  await withTransaction(async (connection) => {
    const [pairRows] = await connection.query(
      `SELECT id, employee_id,
        DATE_FORMAT(punch_at, '%Y-%m-%d') AS punch_date
      FROM attendance_punches
      WHERE id IN (?, ?)
      ORDER BY punch_at ASC, id ASC
      FOR UPDATE`,
      [numericPunchInId, numericPunchOutId]
    );
    if (pairRows.length !== 2) {
      throw new AppError("Attendance punch pair not found", 404);
    }

    const punchIn = pairRows.find((row) => Number(row.id) === numericPunchInId);
    const punchOut = pairRows.find(
      (row) => Number(row.id) === numericPunchOutId
    );
    if (
      Number(punchIn.employee_id) !== Number(punchOut.employee_id) ||
      punchIn.punch_date !== punchOut.punch_date
    ) {
      throw new AppError(
        "Punch in and punch out must belong to the same employee and date",
        400
      );
    }

    const [dayRows] = await connection.query(
      `SELECT id FROM attendance_punches
      WHERE employee_id = ? AND punch_at >= ? AND punch_at < ?
      ORDER BY punch_at ASC, id ASC
      FOR UPDATE`,
      [
        Number(punchIn.employee_id),
        `${punchIn.punch_date} 00:00:00`,
        `${nextIsoDate(punchIn.punch_date)} 00:00:00`
      ]
    );
    const punchInIndex = dayRows.findIndex(
      (row) => Number(row.id) === numericPunchInId
    );
    if (
      punchInIndex < 0 ||
      Number(dayRows[punchInIndex + 1]?.id) !== numericPunchOutId
    ) {
      throw new AppError(
        "Select consecutive punch-in and punch-out records",
        400
      );
    }

    await connection.query(
      "DELETE FROM attendance_punches WHERE id IN (?, ?)",
      [numericPunchInId, numericPunchOutId]
    );
  });
  return { deletedCount: 2 };
}

async function deleteAttendancePunches({ employeeId, date }) {
  const numericEmployeeId = Number(employeeId);
  if (!Number.isInteger(numericEmployeeId) || numericEmployeeId <= 0) {
    throw new AppError("Choose a valid employee", 400);
  }
  if (!validateIsoDate(date)) {
    throw new AppError("A valid attendance date is required (YYYY-MM-DD)", 400);
  }

  const pool = getPool();
  const [employeeRows] = await pool.query(
    "SELECT id FROM employees WHERE id = ? LIMIT 1",
    [numericEmployeeId]
  );
  if (employeeRows.length === 0) {
    throw new AppError("Selected employee not found", 404);
  }

  const [result] = await pool.query(
    `DELETE FROM attendance_punches
    WHERE employee_id = ? AND punch_at >= ? AND punch_at < ?`,
    [numericEmployeeId, `${date} 00:00:00`, `${nextIsoDate(date)} 00:00:00`]
  );
  return { deletedCount: result.affectedRows };
}

async function listAttendance({
  date,
  search = "",
  limit = null,
  offset = 0,
  page = 1
}) {
  if (!validateIsoDate(date)) {
    throw new AppError("A valid attendance date is required (YYYY-MM-DD)", 400);
  }

  const pool = getPool();
  const dateStart = `${date} 00:00:00`;
  const dateEnd = `${date} 23:59:59`;
  const searchTerm = String(search || "").trim();
  const searchClause = searchTerm
    ? "AND (LOWER(e.name) LIKE ? OR LOWER(e.employee_code) LIKE ? OR LOWER(e.swipe_card_no) LIKE ?)"
    : "";
  const searchValues = searchTerm
    ? [
        `%${searchTerm.toLowerCase()}%`,
        `%${searchTerm.toLowerCase()}%`,
        `%${searchTerm.toLowerCase()}%`
      ]
    : [];
  const baseParams = [dateStart, dateEnd, ...searchValues];
  const limitClause = Number.isInteger(Number(limit)) && Number(limit) > 0;

  const [[rows], [countRows], [statRows]] = await Promise.all([
    pool.query(
      `SELECT e.id AS employee_id, e.employee_code, e.name, e.department_name,
        COUNT(p.id) AS punch_count,
        SUM(p.source = 'manual') AS manual_punch_count,
        SUM(p.source = 'excel') AS excel_punch_count,
        DATE_FORMAT(MIN(p.punch_at), '%H:%i:%s') AS first_punch,
        DATE_FORMAT(MAX(p.punch_at), '%H:%i:%s') AS last_punch
      FROM attendance_punches p
      INNER JOIN employees e ON e.id = p.employee_id
      WHERE p.punch_at >= ? AND p.punch_at <= ? ${searchClause}
      GROUP BY e.id, e.employee_code, e.name, e.department_name
      ORDER BY e.name ASC, e.employee_code ASC
      ${limitClause ? "LIMIT ? OFFSET ?" : ""}`,
      limitClause ? [...baseParams, Number(limit), Number(offset)] : baseParams
    ),
    pool.query(
      `SELECT COUNT(*) AS total FROM (
        SELECT p.employee_id
        FROM attendance_punches p
        INNER JOIN employees e ON e.id = p.employee_id
        WHERE p.punch_at >= ? AND p.punch_at <= ? ${searchClause}
        GROUP BY p.employee_id
      ) AS daily_attendance`,
      baseParams
    ),
    pool.query(
      `SELECT COUNT(DISTINCT employee_id) AS employees_present,
        COALESCE(SUM(punch_count), 0) AS total_punches,
        COUNT(DISTINCT CASE WHEN punch_count = 1 THEN employee_id END) AS single_punch_employees
      FROM (
        SELECT employee_id, COUNT(*) AS punch_count
        FROM attendance_punches
        WHERE punch_at >= ? AND punch_at <= ?
        GROUP BY employee_id
      ) AS daily_punches`,
      [dateStart, dateEnd]
    )
  ]);

  const total = Number(countRows[0]?.total || 0);
  return {
    attendance: rows.map((row) => ({
      employeeId: String(row.employee_id),
      employeeCode: row.employee_code,
      name: row.name,
      departmentName: row.department_name,
      date,
      punchCount: Number(row.punch_count),
      manualPunchCount: Number(row.manual_punch_count || 0),
      excelPunchCount: Number(row.excel_punch_count || 0),
      firstPunch: row.first_punch,
      lastPunch: row.last_punch
    })),
    pagination: buildPaginationMeta(total, { limit, page }),
    stats: {
      employeesPresent: Number(statRows[0]?.employees_present || 0),
      totalPunches: Number(statRows[0]?.total_punches || 0),
      singlePunchEmployees: Number(statRows[0]?.single_punch_employees || 0)
    }
  };
}

async function createAttendanceWorkbook(date) {
  if (!validateIsoDate(date)) {
    throw new AppError("A valid attendance date is required (YYYY-MM-DD)", 400);
  }

  const [employees] = await getPool().query(
    `SELECT employee_code, name, designation_name, department_name
    FROM employees
    ORDER BY name ASC, employee_code ASC`
  );
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Shayona HRMS";
  workbook.calcProperties.fullCalcOnLoad = true;

  const worksheet = workbook.addWorksheet("Attendance");
  worksheet.columns = [
    { header: "Date", key: "date", width: 14 },
    { header: "Employee Code", key: "employeeCode", width: 18 },
    { header: "Employee Name", key: "name", width: 28 },
    { header: "Designation", key: "designation", width: 22 },
    { header: "Department", key: "department", width: 22 },
    { header: "Punch In 1", key: "punchIn1", width: 14 },
    { header: "Punch Out 1", key: "punchOut1", width: 14 },
    { header: "Punch In 2", key: "punchIn2", width: 14 },
    { header: "Punch Out 2", key: "punchOut2", width: 14 },
    { header: "Punch In 3", key: "punchIn3", width: 14 },
    { header: "Punch Out 3", key: "punchOut3", width: 14 },
    { header: "Punch In 4", key: "punchIn4", width: 14 },
    { header: "Punch Out 4", key: "punchOut4", width: 14 },
    { header: "Break Out", key: "breakOut", width: 14 },
    { header: "Break In", key: "breakIn", width: 14 },
    { header: "Total Break Duration", key: "totalBreakDuration", width: 23 }
  ];

  const header = worksheet.getRow(1);
  header.height = 24;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF155E75" }
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  worksheet.views = [{ state: "frozen", ySplit: 1 }];

  for (const employee of employees) {
    const row = worksheet.addRow([
      date,
      employee.employee_code || "",
      employee.name || "",
      employee.designation_name || "",
      employee.department_name || "",
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null
    ]);
    const rowNumber = row.number;
    row.getCell(14).value = {
      formula: `IF(AND(G${rowNumber}<>"",H${rowNumber}<>""),G${rowNumber},"")`
    };
    row.getCell(15).value = {
      formula: `IF(AND(G${rowNumber}<>"",H${rowNumber}<>""),H${rowNumber},"")`
    };
    row.getCell(16).value = {
      formula: `SUM(IF(AND(G${rowNumber}<>"",H${rowNumber}<>""),MOD(H${rowNumber}-G${rowNumber},1),0),IF(AND(I${rowNumber}<>"",J${rowNumber}<>""),MOD(J${rowNumber}-I${rowNumber},1),0),IF(AND(K${rowNumber}<>"",L${rowNumber}<>""),MOD(L${rowNumber}-K${rowNumber},1),0))`
    };
    row.getCell(1).numFmt = "yyyy-mm-dd";
    for (let column = 6; column <= 15; column += 1) {
      row.getCell(column).numFmt = "hh:mm";
    }
    row.getCell(16).numFmt = "[h]:mm";
  }
  worksheet.autoFilter = {
    from: "A1",
    to: `P${employees.length + 1}`
  };

  return workbook.xlsx.writeBuffer();
}

const MAX_REPORT_DAYS = 366;
const MAX_OVERNIGHT_SHIFT_MS = 16 * 3600000;

function formatDmyDate(isoDate) {
  const match = String(isoDate || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return String(isoDate || "");
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatDotTime(hhmmss) {
  const match = String(hhmmss || "").match(/^(\d{2}):(\d{2})/);
  if (!match) return "";
  return `${match[1]}.${match[2]}`;
}

function formatDotDuration(totalMinutes) {
  const safe = Math.max(0, Math.floor(Number(totalMinutes) || 0));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${String(hours).padStart(2, "0")}.${String(mins).padStart(2, "0")}`;
}

function formatColonDuration(totalMinutes) {
  const safe = Math.max(0, Math.floor(Number(totalMinutes) || 0));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

async function getPeriodicAttendanceReportData({
  fromDate,
  toDate,
  department = "",
  employeeId = ""
} = {}) {
  const cleanFrom = String(fromDate || "").trim();
  const cleanTo = String(toDate || "").trim();
  if (!validateIsoDate(cleanFrom) || !validateIsoDate(cleanTo)) {
    throw new AppError(
      "Valid from and to dates are required (YYYY-MM-DD)",
      400
    );
  }
  if (cleanFrom > cleanTo) {
    throw new AppError("From date cannot be after To date", 400);
  }

  const daySpan =
    Math.round(
      (Date.parse(`${cleanTo}T00:00:00Z`) -
        Date.parse(`${cleanFrom}T00:00:00Z`)) /
        86400000
    ) + 1;
  if (daySpan > MAX_REPORT_DAYS) {
    throw new AppError(`Date range cannot exceed ${MAX_REPORT_DAYS} days`, 400);
  }

  const cleanDepartment = String(department || "").trim();
  const effectiveDepartment =
    cleanDepartment && cleanDepartment !== "ALL" ? cleanDepartment : "";

  const cleanEmployeeId = String(employeeId || "").trim();
  let numericEmployeeId = null;
  if (cleanEmployeeId) {
    numericEmployeeId = Number(cleanEmployeeId);
    if (!Number.isInteger(numericEmployeeId) || numericEmployeeId <= 0) {
      throw new AppError("Choose a valid employee", 400);
    }
  }

  const pool = getPool();
  const periodStart = `${cleanFrom} 00:00:00`;
  const periodEndExclusive = `${nextIsoDate(cleanTo)} 00:00:00`;
  const overnightFetchEndExclusive = `${addDaysToIsoDate(cleanTo, 2)} 00:00:00`;

  let employeeRows = [];
  if (numericEmployeeId) {
    const [rows] = await pool.query(
      `SELECT id, employee_code, name, company_name, department_name, shift_type, shift1
       FROM employees
       WHERE id = ?
       LIMIT 1`,
      [numericEmployeeId]
    );
    if (rows.length === 0) {
      throw new AppError("Selected employee not found", 404);
    }
    if (
      effectiveDepartment &&
      String(rows[0].department_name || "")
        .trim()
        .toLowerCase() !== effectiveDepartment.toLowerCase()
    ) {
      throw new AppError(
        "No attendance records found for the selected filters",
        404
      );
    }
    employeeRows = rows;
  } else {
    const clauses = ["p.punch_at >= ? AND p.punch_at < ?"];
    const params = [periodStart, periodEndExclusive];
    if (effectiveDepartment) {
      clauses.push("LOWER(TRIM(e.department_name)) = ?");
      params.push(effectiveDepartment.toLowerCase());
    }
    const [rows] = await pool.query(
      `SELECT DISTINCT e.id, e.employee_code, e.name, e.company_name,
              e.department_name, e.shift_type, e.shift1
       FROM employees e
       INNER JOIN attendance_punches p ON p.employee_id = e.id
       WHERE ${clauses.join(" AND ")}
       ORDER BY e.employee_code ASC, e.name ASC`,
      params
    );
    employeeRows = rows;
  }

  if (employeeRows.length === 0) {
    throw new AppError(
      "No attendance records found for the selected period",
      404
    );
  }

  const employeeIds = employeeRows.map((emp) => Number(emp.id));
  const placeholders = employeeIds.map(() => "?").join(", ");

  const [[punchRows], [rosterRows]] = await Promise.all([
    pool.query(
      `SELECT employee_id,
              DATE_FORMAT(punch_at, '%Y-%m-%d') AS punch_date,
              DATE_FORMAT(punch_at, '%H:%i:%s') AS punch_time,
              UNIX_TIMESTAMP(punch_at) * 1000 AS epoch_ms
       FROM attendance_punches
       WHERE employee_id IN (${placeholders}) AND punch_at >= ? AND punch_at < ?
       ORDER BY employee_id ASC, punch_at ASC, id ASC`,
      [...employeeIds, periodStart, overnightFetchEndExclusive]
    ),
    pool.query(
      `SELECT employee_id, roster_date, shift1
       FROM shift_rosters
       WHERE employee_id IN (${placeholders}) AND roster_date >= ? AND roster_date <= ?`,
      [...employeeIds, cleanFrom, cleanTo]
    )
  ]);

  const punchesByEmp = new Map();
  for (const row of punchRows) {
    const empKey = String(row.employee_id);
    if (!punchesByEmp.has(empKey)) {
      punchesByEmp.set(empKey, new Map());
    }
    const dateMap = punchesByEmp.get(empKey);
    if (!dateMap.has(row.punch_date)) {
      dateMap.set(row.punch_date, []);
    }
    dateMap.get(row.punch_date).push({
      date: row.punch_date,
      time: row.punch_time,
      epochMs: Number(row.epoch_ms)
    });
  }

  const rosterShiftMap = new Map();
  for (const row of rosterRows) {
    const shiftValue = String(row.shift1 || "").trim();
    if (shiftValue) {
      rosterShiftMap.set(`${row.employee_id}::${row.roster_date}`, shiftValue);
    }
  }

  const reports = [];
  for (const emp of employeeRows) {
    const empId = String(emp.id);
    const dateMap = punchesByEmp.get(empId);
    if (!dateMap || dateMap.size === 0) continue;

    // Pair overnight check-outs when a day ends on an unpaired punch and the next day starts with one
    const sortedAllDates = [...dateMap.keys()].sort();
    for (const dateIso of sortedAllDates) {
      if (dateIso < cleanFrom || dateIso > cleanTo) continue;
      const dayPunches = dateMap.get(dateIso);
      if (!dayPunches || dayPunches.length % 2 === 0) continue;

      const nextDateIso = nextIsoDate(dateIso);
      const nextDayPunches = dateMap.get(nextDateIso);
      if (!nextDayPunches || nextDayPunches.length % 2 === 0) continue;

      const lastIn = dayPunches[dayPunches.length - 1];
      const firstOut = nextDayPunches[0];
      const diffMs = firstOut.epochMs - lastIn.epochMs;
      if (diffMs > 0 && diffMs <= MAX_OVERNIGHT_SHIFT_MS) {
        dayPunches.push(nextDayPunches.shift());
        if (nextDayPunches.length === 0) {
          dateMap.delete(nextDateIso);
        }
      }
    }

    const reportDates = [...dateMap.keys()]
      .filter((d) => d >= cleanFrom && d <= cleanTo)
      .sort();

    if (reportDates.length === 0) continue;

    let totalMinutes = 0;
    const rows = reportDates.map((dateIso) => {
      const punches = dateMap.get(dateIso);
      const firstPunch = punches[0];
      const lastPunch =
        punches.length >= 2 ? punches[punches.length - 1] : null;
      let dayMinutes = 0;
      for (let i = 0; i + 1 < punches.length; i += 2) {
        const diffMs = punches[i + 1].epochMs - punches[i].epochMs;
        if (diffMs > 0) {
          dayMinutes += Math.floor(diffMs / 60000);
        }
      }
      totalMinutes += dayMinutes;

      const shift =
        rosterShiftMap.get(`${empId}::${dateIso}`) ||
        String(emp.shift1 || "").trim() ||
        "NA";
      const hasSinglePunch = punches.length % 2 === 1;

      return {
        isoDate: dateIso,
        dateTm: formatDmyDate(dateIso),
        inTime: formatDotTime(firstPunch.time),
        outTime: lastPunch ? formatDotTime(lastPunch.time) : "",
        shift,
        inDate: formatDmyDate(firstPunch.date),
        outDate: lastPunch ? formatDmyDate(lastPunch.date) : "",
        wrkHrs: formatDotDuration(dayMinutes),
        workedMinutes: dayMinutes,
        status: hasSinglePunch ? "Single Punch" : ""
      };
    });

    reports.push({
      companyName:
        String(emp.company_name || "").trim() || "Shayona Glass Decor Pvt Ltd",
      fromDate: cleanFrom,
      toDate: cleanTo,
      fromDateDmy: formatDmyDate(cleanFrom),
      toDateDmy: formatDmyDate(cleanTo),
      employee: {
        id: empId,
        employeeCode: emp.employee_code || "",
        name: emp.name || "",
        departmentName: emp.department_name || ""
      },
      rows,
      totalMinutes,
      totalWrkHrs: formatColonDuration(totalMinutes)
    });
  }

  if (reports.length === 0) {
    throw new AppError(
      "No attendance records found for the selected period",
      404
    );
  }

  return {
    fromDate: cleanFrom,
    toDate: cleanTo,
    reports
  };
}

function resolveMonthRange(monthParam) {
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const cleanMonth = String(monthParam || defaultMonth).trim();
  const match = cleanMonth.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (!match) {
    throw new AppError("Month must be in YYYY-MM format", 400);
  }
  const year = Number(match[1]);
  const monthIndex = Number(match[2]);
  const lastDay = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  const fromDate = `${cleanMonth}-01`;
  const toDate = `${cleanMonth}-${String(lastDay).padStart(2, "0")}`;
  return { month: cleanMonth, fromDate, toDate };
}

async function getMyAttendance({ user, month }) {
  const { month: cleanMonth, fromDate, toDate } = resolveMonthRange(month);
  const employee = await authService.findLinkedEmployee(user);

  const emptySummary = {
    daysPresent: 0,
    totalPunches: 0,
    singlePunchDays: 0,
    totalMinutes: 0,
    totalWorkHours: "00:00"
  };

  if (!employee) {
    return {
      linked: false,
      employee: null,
      month: cleanMonth,
      fromDate,
      toDate,
      rows: [],
      summary: emptySummary
    };
  }

  const pool = getPool();
  const queryEnd = nextIsoDate(toDate);
  const [punchRows] = await pool.query(
    `SELECT id,
            DATE_FORMAT(punch_at, '%Y-%m-%d') AS punch_date,
            DATE_FORMAT(punch_at, '%H:%i:%s') AS punch_time,
            source,
            UNIX_TIMESTAMP(punch_at) * 1000 AS epoch_ms
     FROM attendance_punches
     WHERE employee_id = ?
       AND punch_at >= ?
       AND punch_at < ?
     ORDER BY punch_at ASC, id ASC`,
    [Number(employee.id), `${fromDate} 00:00:00`, `${queryEnd} 00:00:00`]
  );

  const dateMap = new Map();
  for (const row of punchRows) {
    const key = row.punch_date;
    if (!dateMap.has(key)) dateMap.set(key, []);
    dateMap.get(key).push({
      id: String(row.id),
      date: row.punch_date,
      time: row.punch_time,
      source: row.source || "manual",
      epochMs: Number(row.epoch_ms || 0)
    });
  }

  const dates = [...dateMap.keys()].sort((a, b) => b.localeCompare(a));
  let totalMinutes = 0;
  let totalPunches = 0;
  let singlePunchDays = 0;

  const rows = dates.map((dateIso) => {
    const punches = dateMap.get(dateIso);
    let dayMinutes = 0;
    for (let i = 0; i + 1 < punches.length; i += 2) {
      const diffMs = punches[i + 1].epochMs - punches[i].epochMs;
      if (diffMs > 0) {
        dayMinutes += Math.floor(diffMs / 60000);
      }
    }

    const isSinglePunch = punches.length % 2 === 1;
    totalMinutes += dayMinutes;
    totalPunches += punches.length;
    if (isSinglePunch) singlePunchDays += 1;

    return {
      date: dateIso,
      firstPunch: punches[0]?.time || "",
      lastPunch: punches.length >= 2 ? punches[punches.length - 1].time : "",
      punchCount: punches.length,
      punches: punches.map(({ id, time, source }) => ({ id, time, source })),
      workedMinutes: dayMinutes,
      workHours: formatColonDuration(dayMinutes),
      status: isSinglePunch ? "Single Punch" : "Present"
    };
  });

  return {
    linked: true,
    employee: {
      id: employee.id,
      employeeCode: employee.employeeCode,
      name: employee.name,
      departmentName: employee.departmentName,
      designationName: employee.designationName,
      shift1: employee.shift1
    },
    month: cleanMonth,
    fromDate,
    toDate,
    rows,
    summary: {
      daysPresent: rows.length,
      totalPunches,
      singlePunchDays,
      totalMinutes,
      totalWorkHours: formatColonDuration(totalMinutes)
    }
  };
}

module.exports = {
  importPunches,
  importAttendanceWorkbook,
  createManualPunches,
  listAttendancePunches,
  updateAttendancePunch,
  deleteAttendancePunch,
  deleteAttendancePunchPair,
  deleteAttendancePunches,
  listAttendance,
  getMyAttendance,
  createAttendanceWorkbook,
  getPeriodicAttendanceReportData
};
