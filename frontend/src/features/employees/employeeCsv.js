const CSV_COLUMNS = [
  'employeeCode',
  'name',
  'fatherName',
  'dateOfBirth',
  'sex',
  'email',
  'qualification',
  'permanentAddress',
  'localAddress',
  'state',
  'city',
  'pin',
  'mobile',
  'experienceHistory',
  'aadhaarNo',
  'panNo',
  'companyId',
  'departmentId',
  'designationId',
  'categoryId',
  'contractorId',
  'contractorName',
  'otAllowed',
  'swipeCardNo',
  'joiningDate',
  'resignDate',
  'entryRequired',
  'status',
  'shiftType',
  'shift1',
  'weeklyOff1',
  'weeklyOff2',
  'showOvertime',
];

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(filename, lines) {
  const content = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([content], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadEmployeeUploadTemplate(sampleEmployees = []) {
  const lines = [CSV_COLUMNS.join(',')];
  if (sampleEmployees[0]) {
    lines.push(
      CSV_COLUMNS.map((col) => escapeCsvCell(sampleEmployees[0][col])).join(',')
    );
  }
  triggerCsvDownload('shayona-emp-upload-template.csv', lines);
}

export function buildErrorCsvLines(errorRows = []) {
  const headers = ['importRow', 'importError', ...CSV_COLUMNS];
  const lines = [headers.join(',')];

  for (const item of errorRows) {
    const raw = item.rawRow || {};
    const values = [
      escapeCsvCell(item.rowNumber ?? ''),
      escapeCsvCell(item.error ?? ''),
      ...CSV_COLUMNS.map((col) => escapeCsvCell(raw[col] ?? item[col] ?? '')),
    ];
    lines.push(values.join(','));
  }

  return lines;
}

export function downloadEmployeeImportErrors(errorRows = []) {
  if (!Array.isArray(errorRows) || errorRows.length === 0) return;
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(
    `employee-import-errors-${dateTag}.csv`,
    buildErrorCsvLines(errorRows)
  );
}

function expandScientificDigits(value) {
  const str = String(value ?? '').trim();
  const match = str.match(/^(\d+)(?:\.(\d+))?[eE]\+?(\d+)$/);
  if (!match) return str;
  const digits = match[1] + (match[2] || '');
  const shift = Number(match[3]) - (match[2] || '').length;
  if (shift < 0) return str;
  return digits + '0'.repeat(shift);
}

function normalizeCsvDate(value) {
  const str = String(value ?? '').trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  const match = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2}|\d{4})$/);
  if (!match) return str;

  const day = match[1].padStart(2, '0');
  const month = match[2].padStart(2, '0');
  let year = match[3];
  if (year.length === 2) {
    const yy = Number(year);
    const pivot = (new Date().getFullYear() % 100) + 5;
    year = String(yy <= pivot ? 2000 + yy : 1900 + yy);
  }
  return `${year}-${month}-${day}`;
}

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseEmployeeCsv(csvText) {
  const cleanText = String(csvText || '').replace(/^\uFEFF/, '');
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error(
      'CSV file must include a header row and at least one employee row.'
    );
  }

  const headers = parseCsvLine(lines[0]);
  const rows = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = parseCsvLine(lines[i]);
    const row = {};
    headers.forEach((header, idx) => {
      if (!header || header === 'importRow' || header === 'importError') return;
      row[header] = values[idx] ?? '';
    });

    const rawCode = String(row.employeeCode || row.userId || '').trim();
    if (/^\d{1,3}$/.test(rawCode)) {
      row.employeeCode = rawCode.padStart(4, '0');
    } else if (rawCode) {
      row.employeeCode = rawCode;
    }
    if (row.employeeCode) {
      row.userId = row.employeeCode;
    }
    if (row.aadhaarNo !== undefined) {
      row.aadhaarNo = expandScientificDigits(row.aadhaarNo);
    }
    if (row.mobile !== undefined) {
      row.mobile = expandScientificDigits(row.mobile);
    }
    if (row.pin !== undefined) {
      row.pin = expandScientificDigits(row.pin);
    }
    if (row.dateOfBirth) {
      row.dateOfBirth = normalizeCsvDate(row.dateOfBirth);
      row.dateOfBirthEnabled = true;
    }
    if (row.joiningDate) {
      row.joiningDate = normalizeCsvDate(row.joiningDate);
      row.joiningDateEnabled = true;
    }
    if (row.resignDate) {
      row.resignDate = normalizeCsvDate(row.resignDate);
      row.resignDateEnabled = true;
    }
    if (typeof row.showOvertime === 'string') {
      row.showOvertime = row.showOvertime.toLowerCase() !== 'false';
    }
    rows.push(row);
  }

  return rows;
}
