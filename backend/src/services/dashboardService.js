const { ACTIONS, SUBJECTS } = require("../ability/abilityConstants");
const { getPool } = require("../config/db");
const { AppError } = require("../utils/AppError");
const authService = require("./authService");

const ALLOWED_DAYS = new Set([7, 14, 30]);

const SHIFT_TYPE_LABELS = {
  G: "General",
  R: "Rotational",
  F: "Flexible",
  S: "Shift"
};

const SOURCE_LABELS = {
  device: "Biometric Device",
  manual: "Manual Entry",
  excel: "Excel / CSV Import"
};

function parseDaysParam(value) {
  if (value === undefined || value === null || value === "") return 14;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || !ALLOWED_DAYS.has(parsed)) {
    throw new AppError("days must be one of 7, 14, or 30", 400);
  }
  return parsed;
}

function toIsoDate(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addUtcDays(isoDate, delta) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return toIsoDate(dt);
}

function formatShortDate(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC"
  });
}

function formatMonthLabel(ym) {
  const [y, m] = String(ym || "")
    .split("-")
    .map(Number);
  if (!y || !m) return String(ym || "");
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return dt.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  });
}

function formatColonDuration(totalMinutes) {
  const safe = Math.max(0, Math.round(Number(totalMinutes) || 0));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function resolveWindowEnd(todayIso, latestPunchIso, days) {
  if (!latestPunchIso) return todayIso;
  const earliestIfToday = addUtcDays(todayIso, -(days - 1));
  if (latestPunchIso >= earliestIfToday && latestPunchIso <= todayIso) {
    return todayIso;
  }
  return latestPunchIso;
}

function buildDateSeries(endIso, days) {
  const dates = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    dates.push(addUtcDays(endIso, -i));
  }
  return dates;
}

function resolveDashboardVariant(user, permissions) {
  const roleName = String(user?.role || "").toLowerCase();
  if (
    permissions.canManageAll ||
    roleName === "admin" ||
    permissions.canReadUsers ||
    permissions.canReadRoles ||
    permissions.canReadPermissions
  ) {
    return "admin";
  }
  if (
    roleName === "hr" ||
    permissions.canReadAttendance ||
    permissions.canReadSalary
  ) {
    return "hr";
  }
  return "employee";
}

async function getWorkforceStats(pool) {
  const [
    [[totals]],
    [deptRows],
    [designationRows],
    [categoryRows],
    [contractorRows],
    [shiftRows]
  ] = await Promise.all([
    pool.query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) AS active,
         SUM(CASE WHEN status = 'Inactive' THEN 1 ELSE 0 END) AS inactive,
         SUM(CASE WHEN status = 'Resigned' THEN 1 ELSE 0 END) AS resigned,
         SUM(CASE WHEN ot_allowed = 'Y' THEN 1 ELSE 0 END) AS ot_enabled
       FROM employees`
    ),
    pool.query(
      `SELECT
         COALESCE(NULLIF(TRIM(department_name), ''), 'Unassigned') AS name,
         COUNT(*) AS count
       FROM employees
       GROUP BY name
       ORDER BY count DESC, name ASC`
    ),
    pool.query(
      `SELECT
         COALESCE(NULLIF(TRIM(designation_name), ''), 'Unassigned') AS name,
         COUNT(*) AS count
       FROM employees
       GROUP BY name
       ORDER BY count DESC, name ASC
       LIMIT 8`
    ),
    pool.query(
      `SELECT
         COALESCE(NULLIF(TRIM(category_name), ''), 'Unassigned') AS name,
         COUNT(*) AS count
       FROM employees
       GROUP BY name
       ORDER BY count DESC, name ASC`
    ),
    pool.query(
      `SELECT
         COALESCE(NULLIF(TRIM(contractor_name), ''), 'Direct / On-Roll') AS name,
         COUNT(*) AS count
       FROM employees
       GROUP BY name
       ORDER BY count DESC, name ASC
       LIMIT 8`
    ),
    pool.query(
      `SELECT
         COALESCE(NULLIF(TRIM(shift_type), ''), 'NA') AS code,
         COUNT(*) AS count
       FROM employees
       GROUP BY code
       ORDER BY count DESC, code ASC`
    )
  ]);

  const total = Number(totals?.total || 0);
  const active = Number(totals?.active || 0);
  const inactive = Number(totals?.inactive || 0);
  const resigned = Number(totals?.resigned || 0);
  const otEnabled = Number(totals?.ot_enabled || 0);

  return {
    total,
    active,
    inactive,
    resigned,
    otEnabled,
    byDepartment: deptRows.map((row) => ({
      name: row.name,
      count: Number(row.count || 0)
    })),
    byDesignation: designationRows.map((row) => ({
      name: row.name,
      count: Number(row.count || 0)
    })),
    byCategory: categoryRows.map((row) => ({
      name: row.name,
      count: Number(row.count || 0)
    })),
    byContractor: contractorRows.map((row) => ({
      name: row.name,
      count: Number(row.count || 0)
    })),
    byShiftType: shiftRows.map((row) => ({
      code: row.code,
      label: SHIFT_TYPE_LABELS[row.code] || row.code,
      count: Number(row.count || 0)
    })),
    byStatus: [
      { name: "Active", count: active },
      { name: "Inactive", count: inactive },
      { name: "Resigned", count: resigned }
    ].filter((item) => item.count > 0)
  };
}

async function getMastersStats(pool, flags) {
  const result = {
    departments: null,
    designations: null,
    contractors: null,
    users: null,
    roles: null,
    permissions: null,
    lockerDocuments: null,
    lockerSizeBytes: null
  };

  const queries = [];

  if (flags.canReadDepartments) {
    queries.push(
      pool
        .query("SELECT COUNT(*) AS count FROM departments")
        .then(([[row]]) => {
          result.departments = Number(row?.count || 0);
        })
    );
  }
  if (flags.canReadDesignations) {
    queries.push(
      pool
        .query("SELECT COUNT(*) AS count FROM designations")
        .then(([[row]]) => {
          result.designations = Number(row?.count || 0);
        })
    );
  }
  if (flags.canReadContractors) {
    queries.push(
      pool
        .query("SELECT COUNT(*) AS count FROM contractors")
        .then(([[row]]) => {
          result.contractors = Number(row?.count || 0);
        })
    );
  }
  if (flags.canReadUsers) {
    queries.push(
      pool.query("SELECT COUNT(*) AS count FROM users").then(([[row]]) => {
        result.users = Number(row?.count || 0);
      })
    );
  }
  if (flags.canReadRoles) {
    queries.push(
      pool.query("SELECT COUNT(*) AS count FROM roles").then(([[row]]) => {
        result.roles = Number(row?.count || 0);
      })
    );
  }
  if (flags.canReadPermissions) {
    queries.push(
      pool
        .query("SELECT COUNT(*) AS count FROM permissions")
        .then(([[row]]) => {
          result.permissions = Number(row?.count || 0);
        })
    );
  }
  if (flags.canReadLocker) {
    queries.push(
      pool
        .query(
          "SELECT COUNT(*) AS count, COALESCE(SUM(file_size_bytes), 0) AS total_bytes FROM locker_documents"
        )
        .then(([[row]]) => {
          result.lockerDocuments = Number(row?.count || 0);
          result.lockerSizeBytes = Number(row?.total_bytes || 0);
        })
    );
  }

  await Promise.all(queries);
  return result;
}

async function getSystemStats(pool, flags) {
  let users = null;
  let rbac = null;

  const tasks = [];

  if (flags.canReadUsers) {
    tasks.push(
      Promise.all([
        pool.query(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active,
             SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS inactive
           FROM users`
        ),
        pool.query(
          `SELECT COALESCE(NULLIF(LOWER(TRIM(role)), ''), 'unassigned') AS role, COUNT(*) AS count
           FROM users
           GROUP BY role
           ORDER BY count DESC, role ASC`
        ),
        pool.query(
          `SELECT id, name, email, role, department, is_active, last_login_at
           FROM users
           ORDER BY last_login_at IS NULL ASC, last_login_at DESC, id DESC
           LIMIT 6`
        )
      ]).then(([[[totals]], [roleRows], [recentRows]]) => {
        users = {
          total: Number(totals?.total || 0),
          active: Number(totals?.active || 0),
          inactive: Number(totals?.inactive || 0),
          byRole: roleRows.map((row) => ({
            role: row.role,
            label: row.role.charAt(0).toUpperCase() + row.role.slice(1),
            count: Number(row.count || 0)
          })),
          recentLogins: recentRows.map((row) => ({
            id: String(row.id),
            name: row.name,
            email: row.email,
            role: row.role,
            department: row.department || "",
            isActive: Boolean(row.is_active),
            lastLoginAt: row.last_login_at
              ? new Date(row.last_login_at).toISOString()
              : null
          }))
        };
      })
    );
  }

  if (flags.canReadRoles || flags.canReadPermissions) {
    tasks.push(
      Promise.all([
        pool.query(
          `SELECT COUNT(*) AS total, SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active FROM roles`
        ),
        pool.query("SELECT COUNT(*) AS total FROM permissions"),
        pool.query("SELECT COUNT(*) AS total FROM role_permissions")
      ]).then(([[[roleTotals]], [[permTotals]], [[linkTotals]]]) => {
        rbac = {
          totalRoles: Number(roleTotals?.total || 0),
          activeRoles: Number(roleTotals?.active || 0),
          totalPermissions: Number(permTotals?.total || 0),
          assignedLinks: Number(linkTotals?.total || 0)
        };
      })
    );
  }

  await Promise.all(tasks);
  if (!users && !rbac) return null;
  return { users, rbac };
}

async function getLockerStats(pool) {
  const [[[totals]], [[auditRow]], [recentRows]] = await Promise.all([
    pool.query(
      `SELECT
         COUNT(*) AS total_documents,
         COALESCE(SUM(file_size_bytes), 0) AS total_size_bytes,
         SUM(CASE WHEN email_verified_at IS NOT NULL THEN 1 ELSE 0 END) AS verified_emails,
         SUM(CASE WHEN locked_until IS NOT NULL AND locked_until > NOW() THEN 1 ELSE 0 END) AS locked_documents
       FROM locker_documents`
    ),
    pool.query("SELECT COUNT(*) AS count FROM locker_audit_logs"),
    pool.query(
      `SELECT id, title, original_filename, file_size_bytes, email_verified_at, lockout_stage, created_at
       FROM locker_documents
       ORDER BY created_at DESC, id DESC
       LIMIT 5`
    )
  ]);

  return {
    totalDocuments: Number(totals?.total_documents || 0),
    totalSizeBytes: Number(totals?.total_size_bytes || 0),
    verifiedEmails: Number(totals?.verified_emails || 0),
    lockedDocuments: Number(totals?.locked_documents || 0),
    auditEventCount: Number(auditRow?.count || 0),
    recentDocuments: recentRows.map((row) => ({
      id: String(row.id),
      title: row.title,
      originalFilename: row.original_filename,
      fileSizeBytes: Number(row.file_size_bytes || 0),
      emailVerified: Boolean(row.email_verified_at),
      lockoutStage: Number(row.lockout_stage || 0),
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : null
    }))
  };
}

async function getAttendanceStats(pool, days, todayIso) {
  const [[rangeRow]] = await pool.query(
    `SELECT DATE_FORMAT(MAX(punch_at), '%Y-%m-%d') AS latest_date
     FROM attendance_punches`
  );
  const latestPunchDate = rangeRow?.latest_date || null;
  const windowEnd = resolveWindowEnd(todayIso, latestPunchDate, days);
  const windowStart = addUtcDays(windowEnd, -(days - 1));
  const queryEndExclusive = addUtcDays(windowEnd, 1);

  const [[dailyRows], [sourceRows], [alertRows]] = await Promise.all([
    pool.query(
      `SELECT
         d.punch_date,
         COUNT(*) AS employees_present,
         SUM(d.punch_count) AS total_punches,
         SUM(CASE WHEN MOD(d.punch_count, 2) = 1 THEN 1 ELSE 0 END) AS single_punch_employees
       FROM (
         SELECT
           DATE_FORMAT(punch_at, '%Y-%m-%d') AS punch_date,
           employee_id,
           COUNT(*) AS punch_count
         FROM attendance_punches
         WHERE punch_at >= ? AND punch_at < ?
         GROUP BY punch_date, employee_id
       ) AS d
       GROUP BY d.punch_date
       ORDER BY d.punch_date ASC`,
      [`${windowStart} 00:00:00`, `${queryEndExclusive} 00:00:00`]
    ),
    pool.query(
      `SELECT
         COALESCE(source, 'manual') AS source,
         COUNT(*) AS count
       FROM attendance_punches
       WHERE punch_at >= ? AND punch_at < ?
       GROUP BY source
       ORDER BY count DESC`,
      [`${windowStart} 00:00:00`, `${queryEndExclusive} 00:00:00`]
    ),
    pool.query(
      `SELECT
         DATE_FORMAT(p.punch_at, '%Y-%m-%d') AS punch_date,
         p.employee_id,
         e.employee_code,
         e.name,
         e.department_name,
         COUNT(*) AS punch_count,
         DATE_FORMAT(MIN(p.punch_at), '%H:%i:%s') AS first_punch
       FROM attendance_punches p
       INNER JOIN employees e ON e.id = p.employee_id
       WHERE p.punch_at >= ? AND p.punch_at < ?
       GROUP BY punch_date, p.employee_id, e.employee_code, e.name, e.department_name
       HAVING MOD(COUNT(*), 2) = 1
       ORDER BY punch_date DESC, e.name ASC
       LIMIT 6`,
      [`${windowStart} 00:00:00`, `${queryEndExclusive} 00:00:00`]
    )
  ]);

  const byDate = new Map(
    dailyRows.map((row) => [
      row.punch_date,
      {
        employeesPresent: Number(row.employees_present || 0),
        totalPunches: Number(row.total_punches || 0),
        singlePunchEmployees: Number(row.single_punch_employees || 0)
      }
    ])
  );

  const dateSeries = buildDateSeries(windowEnd, days);
  const trend = dateSeries.map((dateIso) => {
    const stat = byDate.get(dateIso) || {
      employeesPresent: 0,
      totalPunches: 0,
      singlePunchEmployees: 0
    };
    return {
      date: dateIso,
      label: formatShortDate(dateIso),
      employeesPresent: stat.employeesPresent,
      totalPunches: stat.totalPunches,
      singlePunchEmployees: stat.singlePunchEmployees
    };
  });

  const activeDays = trend.filter((item) => item.employeesPresent > 0);
  const totalPunchesWindow = trend.reduce(
    (sum, item) => sum + item.totalPunches,
    0
  );
  const singlePunchWindow = trend.reduce(
    (sum, item) => sum + item.singlePunchEmployees,
    0
  );
  const avgDailyPresent =
    activeDays.length > 0
      ? Number(
          (
            activeDays.reduce((sum, item) => sum + item.employeesPresent, 0) /
            activeDays.length
          ).toFixed(1)
        )
      : 0;
  const latestDayStats = latestPunchDate
    ? byDate.get(latestPunchDate) || trend[trend.length - 1]
    : null;

  return {
    days,
    windowStart,
    windowEnd,
    latestPunchDate,
    isHistoricalWindow: windowEnd !== todayIso,
    trend,
    sourceBreakdown: sourceRows.map((row) => ({
      source: row.source,
      name: SOURCE_LABELS[row.source] || row.source,
      count: Number(row.count || 0)
    })),
    singlePunchAlerts: alertRows.map((row) => ({
      date: row.punch_date,
      label: formatShortDate(row.punch_date),
      employeeId: String(row.employee_id),
      employeeCode: row.employee_code,
      name: row.name,
      departmentName: row.department_name || "",
      punchCount: Number(row.punch_count || 0),
      firstPunch: row.first_punch
    })),
    summary: {
      latestPresent: latestDayStats?.employeesPresent || 0,
      latestPunches: latestDayStats?.totalPunches || 0,
      totalPunchesWindow,
      singlePunchWindow,
      avgDailyPresent,
      activePunchDays: activeDays.length
    }
  };
}

async function getPayrollStats(pool) {
  const [[monthlyRows], [recentTransferRows]] = await Promise.all([
    pool.query(
      `SELECT
         salary_month,
         COUNT(*) AS headcount,
         SUM(regular_pay) AS regular_pay,
         SUM(overtime_pay) AS overtime_pay,
         SUM(allowances_amount) AS allowances_amount,
         SUM(pf_amount) AS pf_amount,
         SUM(deductions_amount) AS deductions_amount,
         SUM(net_salary) AS net_salary,
         SUM(CASE WHEN status = 'Transferred' THEN 1 ELSE 0 END) AS transferred_count,
         SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending_count
       FROM salary_transfers
       GROUP BY salary_month
       ORDER BY salary_month DESC
       LIMIT 6`
    ),
    pool.query(
      `SELECT
         st.id,
         st.salary_month,
         st.department_name,
         st.present_days,
         st.overtime_hours,
         st.net_salary,
         st.status,
         e.employee_code,
         e.name AS employee_name
       FROM salary_transfers st
       INNER JOIN employees e ON e.id = st.employee_id
       ORDER BY st.salary_month DESC, st.id DESC
       LIMIT 6`
    )
  ]);

  const ordered = [...monthlyRows].reverse();
  const monthlyTrend = ordered.map((row) => {
    const regularPay = Number(row.regular_pay || 0);
    const overtimePay = Number(row.overtime_pay || 0);
    const allowances = Number(row.allowances_amount || 0);
    const pfAmount = Number(row.pf_amount || 0);
    const deductions = Number(row.deductions_amount || 0);
    const netSalary = Number(row.net_salary || 0);
    return {
      month: row.salary_month,
      label: formatMonthLabel(row.salary_month),
      headcount: Number(row.headcount || 0),
      regularPay,
      overtimePay,
      allowances,
      pfAmount,
      deductions,
      grossPay: regularPay + overtimePay + allowances,
      netSalary,
      transferredCount: Number(row.transferred_count || 0),
      pendingCount: Number(row.pending_count || 0)
    };
  });

  const latestMonth = monthlyTrend[monthlyTrend.length - 1] || null;
  let byDepartment = [];
  if (latestMonth) {
    const [deptRows] = await pool.query(
      `SELECT
         COALESCE(NULLIF(TRIM(department_name), ''), 'Unassigned') AS name,
         SUM(net_salary) AS net_salary,
         COUNT(*) AS employee_count
       FROM salary_transfers
       WHERE salary_month = ?
       GROUP BY name
       ORDER BY net_salary DESC, name ASC`,
      [latestMonth.month]
    );
    byDepartment = deptRows.map((row) => ({
      name: row.name,
      netSalary: Number(row.net_salary || 0),
      employeeCount: Number(row.employee_count || 0)
    }));
  }

  return {
    latestMonth,
    monthlyTrend,
    byDepartment,
    recentTransfers: recentTransferRows.map((row) => ({
      id: String(row.id),
      month: row.salary_month,
      label: formatMonthLabel(row.salary_month),
      employeeCode: row.employee_code,
      employeeName: row.employee_name,
      departmentName: row.department_name || "",
      presentDays: Number(row.present_days || 0),
      overtimeHours: Number(row.overtime_hours || 0),
      netSalary: Number(row.net_salary || 0),
      status: row.status
    }))
  };
}

async function getPersonalStats(pool, user, days, todayIso) {
  const employee = await authService.findLinkedEmployee(user);
  const userIdNum = Number(user?.id || 0);

  if (!employee) {
    let myDocumentsCount = 0;
    if (userIdNum > 0) {
      const [[docRow]] = await pool.query(
        "SELECT COUNT(*) AS count FROM locker_documents WHERE owner_user_id = ?",
        [userIdNum]
      );
      myDocumentsCount = Number(docRow?.count || 0);
    }

    return {
      linked: false,
      employee: null,
      windowStart: null,
      windowEnd: null,
      latestPunchDate: null,
      isHistoricalWindow: false,
      windowSummary: null,
      monthSummary: null,
      dailyHours: [],
      recentPunches: [],
      mySalary: [],
      myDocumentsCount
    };
  }

  const empId = Number(employee.id);
  const [[rangeRow]] = await pool.query(
    `SELECT DATE_FORMAT(MAX(punch_at), '%Y-%m-%d') AS latest_date
     FROM attendance_punches
     WHERE employee_id = ?`,
    [empId]
  );

  const latestPunchDate = rangeRow?.latest_date || null;
  const windowEnd = resolveWindowEnd(todayIso, latestPunchDate, days);
  const windowStart = addUtcDays(windowEnd, -(days - 1));
  const queryEndExclusive = addUtcDays(windowEnd, 1);

  const summaryMonth = (latestPunchDate || todayIso).slice(0, 7);
  const [mYear, mMonth] = summaryMonth.split("-").map(Number);
  const monthStart = `${summaryMonth}-01`;
  const lastDay = new Date(Date.UTC(mYear, mMonth, 0)).getUTCDate();
  const monthEndExclusive = addUtcDays(
    `${summaryMonth}-${String(lastDay).padStart(2, "0")}`,
    1
  );

  const [[punchRows], [monthPunchRows], [mySalaryRows], [[myDocRow]]] =
    await Promise.all([
      pool.query(
        `SELECT
           DATE_FORMAT(punch_at, '%Y-%m-%d') AS punch_date,
           DATE_FORMAT(punch_at, '%H:%i:%s') AS punch_time,
           UNIX_TIMESTAMP(punch_at) * 1000 AS epoch_ms
         FROM attendance_punches
         WHERE employee_id = ?
           AND punch_at >= ?
           AND punch_at < ?
         ORDER BY punch_at ASC, id ASC`,
        [empId, `${windowStart} 00:00:00`, `${queryEndExclusive} 00:00:00`]
      ),
      pool.query(
        `SELECT
           DATE_FORMAT(punch_at, '%Y-%m-%d') AS punch_date,
           UNIX_TIMESTAMP(punch_at) * 1000 AS epoch_ms
         FROM attendance_punches
         WHERE employee_id = ?
           AND punch_at >= ?
           AND punch_at < ?
         ORDER BY punch_at ASC, id ASC`,
        [empId, `${monthStart} 00:00:00`, `${monthEndExclusive} 00:00:00`]
      ),
      pool.query(
        `SELECT salary_month, present_days, worked_hours, overtime_hours, net_salary, status
         FROM salary_transfers
         WHERE employee_id = ?
         ORDER BY salary_month DESC
         LIMIT 3`,
        [empId]
      ),
      pool.query(
        `SELECT COUNT(*) AS count
         FROM locker_documents
         WHERE owner_user_id = ? OR employee_id = ?`,
        [userIdNum, empId]
      )
    ]);

  const dayMap = new Map();
  for (const row of punchRows) {
    if (!dayMap.has(row.punch_date)) dayMap.set(row.punch_date, []);
    dayMap.get(row.punch_date).push({
      time: row.punch_time,
      epochMs: Number(row.epoch_ms || 0)
    });
  }

  let totalMinutes = 0;
  let totalPunches = 0;
  let singlePunchDays = 0;
  let daysPresent = 0;

  const dailyHours = buildDateSeries(windowEnd, days).map((dateIso) => {
    const entries = dayMap.get(dateIso) || [];
    let dayMinutes = 0;
    for (let i = 0; i + 1 < entries.length; i += 2) {
      const diff = entries[i + 1].epochMs - entries[i].epochMs;
      if (diff > 0) dayMinutes += Math.floor(diff / 60000);
    }
    const isPresent = entries.length > 0;
    const isSingle = entries.length % 2 === 1;
    if (isPresent) daysPresent += 1;
    if (isSingle) singlePunchDays += 1;
    totalMinutes += dayMinutes;
    totalPunches += entries.length;

    return {
      date: dateIso,
      label: formatShortDate(dateIso),
      punchCount: entries.length,
      firstPunch: entries[0]?.time || "",
      lastPunch: entries.length >= 2 ? entries[entries.length - 1].time : "",
      workedMinutes: dayMinutes,
      workHours: formatColonDuration(dayMinutes),
      workHoursDecimal: Number((dayMinutes / 60).toFixed(2)),
      status: !isPresent ? "No Punch" : isSingle ? "Single Punch" : "Present"
    };
  });

  const recentPunches = [...dailyHours]
    .filter((d) => d.punchCount > 0)
    .reverse()
    .slice(0, 8);

  const monthMap = new Map();
  for (const row of monthPunchRows) {
    if (!monthMap.has(row.punch_date)) monthMap.set(row.punch_date, []);
    monthMap.get(row.punch_date).push(Number(row.epoch_ms || 0));
  }
  let monthMinutes = 0;
  let monthPunches = 0;
  let monthSingleDays = 0;
  for (const epochs of monthMap.values()) {
    for (let i = 0; i + 1 < epochs.length; i += 2) {
      const diff = epochs[i + 1] - epochs[i];
      if (diff > 0) monthMinutes += Math.floor(diff / 60000);
    }
    monthPunches += epochs.length;
    if (epochs.length % 2 === 1) monthSingleDays += 1;
  }
  const monthDaysPresent = monthMap.size;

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
    windowStart,
    windowEnd,
    latestPunchDate,
    isHistoricalWindow: windowEnd !== todayIso,
    windowSummary: {
      daysPresent,
      totalPunches,
      singlePunchDays,
      totalWorkHours: formatColonDuration(totalMinutes),
      avgHoursPerDay:
        daysPresent > 0
          ? Number((totalMinutes / 60 / daysPresent).toFixed(1))
          : 0
    },
    monthSummary: {
      month: summaryMonth,
      label: formatMonthLabel(summaryMonth),
      daysPresent: monthDaysPresent,
      totalPunches: monthPunches,
      singlePunchDays: monthSingleDays,
      totalWorkHours: formatColonDuration(monthMinutes),
      avgHoursPerDay:
        monthDaysPresent > 0
          ? Number((monthMinutes / 60 / monthDaysPresent).toFixed(1))
          : 0
    },
    dailyHours,
    recentPunches,
    mySalary: mySalaryRows.map((row) => ({
      month: row.salary_month,
      label: formatMonthLabel(row.salary_month),
      presentDays: Number(row.present_days || 0),
      workedHours: Number(row.worked_hours || 0),
      overtimeHours: Number(row.overtime_hours || 0),
      netSalary: Number(row.net_salary || 0),
      status: row.status
    })),
    myDocumentsCount: Number(myDocRow?.count || 0)
  };
}

async function getDashboardSummary({ user, ability, days }) {
  const cleanDays = parseDaysParam(days);
  const pool = getPool();
  const todayIso = toIsoDate(new Date());

  const permissions = {
    canManageAll: ability.can(ACTIONS.MANAGE, SUBJECTS.ALL),
    canReadEmployees: ability.can(ACTIONS.READ, SUBJECTS.EMPLOYEE),
    canReadRoster: ability.can(ACTIONS.READ, SUBJECTS.ROSTER),
    canReadAttendance: ability.can(ACTIONS.READ, SUBJECTS.ATTENDANCE),
    canReadSalary: ability.can(ACTIONS.READ, SUBJECTS.SALARY),
    canReadDepartments: ability.can(ACTIONS.READ, SUBJECTS.DEPARTMENT),
    canReadDesignations: ability.can(ACTIONS.READ, SUBJECTS.DESIGNATION),
    canReadContractors: ability.can(ACTIONS.READ, SUBJECTS.CONTRACTOR),
    canReadLocker: ability.can(ACTIONS.READ, SUBJECTS.LOCKER),
    canReadUsers: ability.can(ACTIONS.READ, SUBJECTS.USER),
    canReadRoles: ability.can(ACTIONS.READ, SUBJECTS.ROLE),
    canReadPermissions: ability.can(ACTIONS.READ, SUBJECTS.PERMISSION)
  };

  const dashboardVariant = resolveDashboardVariant(user, permissions);

  const [workforce, masters, attendance, payroll, system, locker, personal] =
    await Promise.all([
      permissions.canReadEmployees
        ? getWorkforceStats(pool)
        : Promise.resolve(null),
      getMastersStats(pool, permissions),
      permissions.canReadAttendance
        ? getAttendanceStats(pool, cleanDays, todayIso)
        : Promise.resolve(null),
      permissions.canReadSalary ? getPayrollStats(pool) : Promise.resolve(null),
      getSystemStats(pool, permissions),
      permissions.canReadLocker ? getLockerStats(pool) : Promise.resolve(null),
      getPersonalStats(pool, user, cleanDays, todayIso)
    ]);

  return {
    generatedAt: new Date().toISOString(),
    days: cleanDays,
    dashboardVariant,
    permissions,
    workforce,
    masters,
    attendance,
    payroll,
    system,
    locker,
    personal
  };
}

module.exports = {
  getDashboardSummary
};
