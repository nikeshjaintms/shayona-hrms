const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const SHIFT_META = {
  morning: {
    key: 'morning',
    code: 'M',
    label: 'Morning',
    shortLabel: 'Morn',
    time: '06:00 - 14:00',
    badgeClass: 'border-primary/30 bg-accent text-accent-foreground',
    dotClass: 'bg-primary',
  },
  general: {
    key: 'general',
    code: 'G',
    label: 'General',
    shortLabel: 'Gen',
    time: '09:00 - 18:00',
    badgeClass: 'border-secondary/30 bg-secondary/12 text-secondary',
    dotClass: 'bg-secondary',
  },
  afternoon: {
    key: 'afternoon',
    code: 'A',
    label: 'Afternoon',
    shortLabel: 'Aft',
    time: '14:00 - 22:00',
    badgeClass: 'border-brand-gold/50 bg-brand-gold/25 text-amber-900',
    dotClass: 'bg-amber-500',
  },
  night: {
    key: 'night',
    code: 'N',
    label: 'Night',
    shortLabel: 'Night',
    time: '22:00 - 06:00',
    badgeClass: 'border-slate-300 bg-slate-800 text-white',
    dotClass: 'bg-slate-800',
  },
  fixed: {
    key: 'fixed',
    code: 'F',
    label: 'Fixed Shift',
    shortLabel: 'Fixed',
    time: 'Standard Hours',
    badgeClass: 'border-sky-300 bg-sky-50 text-sky-800',
    dotClass: 'bg-sky-600',
  },
  half: {
    key: 'half',
    code: 'HD',
    label: 'Half Day',
    shortLabel: 'Half',
    time: 'Saturday Half Day',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-800',
    dotClass: 'bg-amber-500',
  },
  off: {
    key: 'off',
    code: 'WO',
    label: 'Weekly Off',
    shortLabel: 'Off',
    time: 'Holiday / Off',
    badgeClass: 'border-brand-magenta/25 bg-brand-magenta/10 text-brand-magenta',
    dotClass: 'bg-brand-magenta',
  },
  inactive: {
    key: 'inactive',
    code: '—',
    label: 'Inactive / Resigned',
    shortLabel: 'N/A',
    time: 'Not Active',
    badgeClass: 'border-border bg-muted text-muted-foreground',
    dotClass: 'bg-muted-foreground',
  },
};

export function toIsoDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDateLocal(isoStr) {
  const [y, m, d] = String(isoStr).split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(date, offset) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
}

export function getMonthDates(year, monthIndex) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  return Array.from(
    { length: daysInMonth },
    (_, i) => new Date(year, monthIndex, i + 1)
  );
}

export function getMonthCalendarCells(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const leading = firstDay.getDay();
  const cells = [];

  for (let i = leading; i > 0; i -= 1) {
    cells.push({ date: addDays(firstDay, -i), inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push({ date: new Date(year, monthIndex, d), inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1].date;
    cells.push({ date: addDays(last, 1), inMonth: false });
  }

  return cells;
}

function resolveBaseShiftKey(employee) {
  const shiftStr = String(employee.shift1 || '').toLowerCase();
  if (shiftStr.includes('morning')) return 'morning';
  if (shiftStr.includes('general')) return 'general';
  if (shiftStr.includes('afternoon')) return 'afternoon';
  if (shiftStr.includes('night')) return 'night';
  if (employee.shiftType === 'G') return 'general';
  return 'fixed';
}

export function buildRosterLookupMap(rosters = []) {
  const map = new Map();
  for (const entry of rosters) {
    if (entry?.employeeId && entry?.date) {
      map.set(`${entry.employeeId}::${entry.date}`, entry);
    }
  }
  return map;
}

export function getRosterEntryShift(entry) {
  if (!entry || !SHIFT_META[entry.shiftKey]) return null;
  const meta = SHIFT_META[entry.shiftKey];
  const isOverride = Boolean(entry.isOverride);
  return {
    ...meta,
    reason: entry.note || meta.time,
    isWorking: entry.shiftKey !== 'off',
    isOverride,
    rosterId: isOverride ? entry.id : null,
    note: entry.note || '',
    shiftType: entry.shiftType || 'F',
  };
}

export function getRecordedShiftForDate(employeeId, date, rosterMap = null) {
  if (!rosterMap || !employeeId) return null;
  const dateStr = typeof date === 'string' ? date : toIsoDateString(date);
  const entry = rosterMap.get(`${employeeId}::${dateStr}`);
  return getRosterEntryShift(entry);
}

export function groupRostersByDate(rosters = []) {
  const byDate = new Map();
  for (const entry of rosters) {
    if (!entry?.date) continue;
    const list = byDate.get(entry.date);
    if (list) {
      list.push(entry);
    } else {
      byDate.set(entry.date, [entry]);
    }
  }
  return byDate;
}

export function getEmployeeShiftForDate(employee, date, rosterMap = null) {
  const dateStr = toIsoDateString(date);

  if (employee.status === 'Inactive' || employee.status === 'Resigned') {
    return {
      ...SHIFT_META.inactive,
      reason: employee.status,
      isWorking: false,
      isOverride: false,
      shiftType: employee.shiftType || 'F',
    };
  }

  if (employee.joiningDateEnabled && employee.joiningDate && dateStr < employee.joiningDate) {
    return {
      ...SHIFT_META.inactive,
      reason: 'Before Joining',
      isWorking: false,
      isOverride: false,
      shiftType: employee.shiftType || 'F',
    };
  }

  if (employee.resignDateEnabled && employee.resignDate && dateStr > employee.resignDate) {
    return {
      ...SHIFT_META.inactive,
      reason: 'Resigned',
      isWorking: false,
      isOverride: false,
      shiftType: employee.shiftType || 'F',
    };
  }

  const override = rosterMap?.get(`${employee.id}::${dateStr}`);
  if (override && SHIFT_META[override.shiftKey]) {
    const meta = SHIFT_META[override.shiftKey];
    return {
      ...meta,
      reason: override.note || meta.time,
      isWorking: override.shiftKey !== 'off',
      isOverride: true,
      rosterId: override.id,
      note: override.note || '',
      shiftType: override.shiftType || employee.shiftType || 'F',
    };
  }

  const dayCode = DAY_CODES[date.getDay()];
  if (
    employee.weeklyOff1 === dayCode ||
    (employee.weeklyOff2 && employee.weeklyOff2 !== 'NONE' && employee.weeklyOff2 === dayCode)
  ) {
    return {
      ...SHIFT_META.off,
      reason: `Weekly Off (${dayCode})`,
      isWorking: false,
      isOverride: false,
      shiftType: employee.shiftType || 'F',
    };
  }

  const baseKey = resolveBaseShiftKey(employee);
  const baseMeta = SHIFT_META[baseKey];

  if (dayCode === 'SAT') {
    const satOrdinal = Math.ceil(date.getDate() / 7);
    if (Array.isArray(employee.saturdayOff) && employee.saturdayOff.includes(satOrdinal)) {
      return {
        ...SHIFT_META.off,
        reason: `${satOrdinal} Sat Off`,
        isWorking: false,
        isOverride: false,
        shiftType: employee.shiftType || 'F',
      };
    }
    if (Array.isArray(employee.saturdayHalfDay) && employee.saturdayHalfDay.includes(satOrdinal)) {
      return {
        ...SHIFT_META.half,
        reason: `${baseMeta.label} (Half Day)`,
        baseShiftKey: baseKey,
        isWorking: true,
        isOverride: false,
        shiftType: employee.shiftType || 'F',
      };
    }
  }

  return {
    ...baseMeta,
    reason: employee.shift1 && employee.shift1 !== 'NA' ? employee.shift1 : baseMeta.time,
    isWorking: true,
    isOverride: false,
    shiftType: employee.shiftType || 'F',
  };
}
