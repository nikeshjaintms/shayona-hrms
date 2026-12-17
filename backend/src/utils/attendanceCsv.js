const { AppError } = require("./AppError");

const MAX_CSV_BYTES = 4 * 1024 * 1024;
const MAX_CSV_ROWS = 20000;
const MAX_CSV_COLUMNS = 100;

function parseCsv(text) {
  if (typeof text !== "string" || !text.trim()) {
    throw new AppError("Choose a non-empty CSV file", 400);
  }
  if (Buffer.byteLength(text, "utf8") > MAX_CSV_BYTES) {
    throw new AppError("CSV file must be 4 MB or smaller", 413);
  }

  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  let quoteClosed = false;
  const input = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];

    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
          quoteClosed = true;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (quoteClosed && char !== "," && char !== "\r" && char !== "\n") {
      if (char === " " || char === "\t") continue;
      throw new AppError(`Unexpected content after a quoted CSV field`, 400);
    }

    if (char === '"' && field.length === 0) {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
      quoteClosed = false;
    } else if (char === "\r" || char === "\n") {
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
      quoteClosed = false;
      if (char === "\r" && input[i + 1] === "\n") i += 1;
    } else if (char === '"') {
      throw new AppError("Invalid quote in CSV file", 400);
    } else {
      field += char;
    }
  }

  if (inQuotes) {
    throw new AppError("CSV file contains an unclosed quoted field", 400);
  }
  if (field.length || row.length || quoteClosed) {
    row.push(field);
    if (row.some((value) => value.trim())) rows.push(row);
  }
  if (rows.length < 2) {
    throw new AppError(
      "CSV must include a header row and at least one record",
      400
    );
  }
  if (rows.length - 1 > MAX_CSV_ROWS) {
    throw new AppError(
      `CSV cannot contain more than ${MAX_CSV_ROWS} records`,
      400
    );
  }

  const headers = rows[0].map((header) => header.trim());
  if (headers.length > MAX_CSV_COLUMNS) {
    throw new AppError(
      `CSV cannot contain more than ${MAX_CSV_COLUMNS} columns`,
      400
    );
  }
  if (headers.some((header) => !header)) {
    throw new AppError("Every CSV column must have a header", 400);
  }
  const normalizedHeaders = headers.map((header) => header.toLowerCase());
  if (new Set(normalizedHeaders).size !== normalizedHeaders.length) {
    throw new AppError("CSV column headers must be unique", 400);
  }

  const records = rows.slice(1).map((values, index) => {
    if (values.length !== headers.length) {
      throw new AppError(
        `CSV row ${index + 2} has ${values.length} values; expected ${headers.length}`,
        400
      );
    }
    return {
      rowNumber: index + 2,
      values
    };
  });

  return { headers, records };
}

function parsePunchDateTime(value, format) {
  const raw = String(value || "").trim();
  const timeMatch = raw.match(/^(.*?)(?:\s+|T)(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!timeMatch) return null;

  const datePattern = {
    YMD: /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/,
    DMY: /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/,
    MDY: /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/
  }[format];
  if (!datePattern) return null;

  const dateMatch = timeMatch[1].match(datePattern);
  if (!dateMatch) return null;

  let year;
  let month;
  let day;
  if (format === "YMD") {
    [, year, month, day] = dateMatch;
  } else if (format === "DMY") {
    [, day, month, year] = dateMatch;
  } else {
    [, month, day, year] = dateMatch;
  }

  const hour = Number(timeMatch[2]);
  const minute = Number(timeMatch[3]);
  const second = Number(timeMatch[4] || 0);
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (y < 1000 || y > 9999) return null;
  const date = new Date(Date.UTC(y, m - 1, d));

  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }

  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}`;
}

module.exports = {
  MAX_CSV_BYTES,
  parseCsv,
  parsePunchDateTime
};
