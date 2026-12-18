const { getPool } = require("../config/db");
const salaryService = require("./salaryService");
const { AppError } = require("../utils/AppError");

const YEAR_MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const YEAR_RE = /^(20\d{2}|2100)$/;
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

function resolveReportMonths({
  month = "",
  fromMonth = "",
  toMonth = "",
  year = ""
} = {}) {
  const cleanMonth = String(month || "").trim();
  const cleanFrom = String(fromMonth || "").trim();
  const cleanTo = String(toMonth || "").trim();
  const cleanYear = String(year || "").trim();

  if (cleanFrom || cleanTo) {
    const start = cleanFrom || cleanTo;
    const end = cleanTo || cleanFrom;
    if (!YEAR_MONTH_RE.test(start) || !YEAR_MONTH_RE.test(end)) {
      throw new AppError(
        "Valid from and to months (YYYY-MM) are required",
        400
      );
    }
    if (start > end) {
      throw new AppError("From month cannot be after To month", 400);
    }
    const [sy, sm] = start.split("-").map(Number);
    const [ey, em] = end.split("-").map(Number);
    const count = (ey - sy) * 12 + (em - sm) + 1;
    if (count > 24) {
      throw new AppError("Month range cannot exceed 24 months", 400);
    }
    const months = [];
    let y = sy;
    let m = sm;
    for (let i = 0; i < count; i += 1) {
      months.push(`${y}-${String(m).padStart(2, "0")}`);
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
    return {
      months,
      rangeLabel: start === end ? start : `${start}_to_${end}`,
      filterYear:
        start.slice(0, 4) === end.slice(0, 4) ? Number(start.slice(0, 4)) : null
    };
  }

  if (cleanMonth && cleanMonth !== "ALL") {
    if (!YEAR_MONTH_RE.test(cleanMonth)) {
      throw new AppError("A valid month (YYYY-MM) is required", 400);
    }
    return {
      months: [cleanMonth],
      rangeLabel: cleanMonth,
      filterYear: Number(cleanMonth.slice(0, 4))
    };
  }

  if (cleanYear && cleanYear !== "ALL") {
    if (!YEAR_RE.test(cleanYear)) {
      throw new AppError("A valid year (YYYY) is required", 400);
    }
    return {
      months: [],
      rangeLabel: cleanYear,
      filterYear: Number(cleanYear)
    };
  }

  return {
    months: [],
    rangeLabel: "all",
    filterYear: null
  };
}

async function getFullSalaryExcelReportData({
  month = "",
  fromMonth = "",
  toMonth = "",
  year = "",
  department = "",
  search = ""
} = {}) {
  const { months, rangeLabel, filterYear } = resolveReportMonths({
    month,
    fromMonth,
    toMonth,
    year
  });

  const pool = getPool();
  const empClauses = [];
  const empParams = [];

  const cleanDept = String(department || "").trim();
  if (cleanDept && cleanDept !== "ALL") {
    empClauses.push("LOWER(TRIM(e.department_name)) = ?");
    empParams.push(cleanDept.toLowerCase());
  }

  const cleanSearch = String(search || "").trim();
  if (cleanSearch) {
    const like = `%${cleanSearch.toLowerCase()}%`;
    empClauses.push(
      "(LOWER(e.employee_code) LIKE ? OR LOWER(e.name) LIKE ? OR LOWER(e.department_name) LIKE ?)"
    );
    empParams.push(like, like, like);
  }

  const empWhere = empClauses.length ? `WHERE ${empClauses.join(" AND ")}` : "";
  const [employeeRows] = await pool.query(
    `SELECT id, employee_code, name, status, department_name, designation_name,
            category_name, contractor_name, mobile, email, joining_date,
            pan_no, aadhaar_no, swipe_card_no, ot_allowed
     FROM employees e
     ${empWhere}
     ORDER BY e.employee_code ASC, e.name ASC`,
    empParams
  );

  if (employeeRows.length === 0) {
    throw new AppError("No employees found matching the selected filters", 404);
  }

  const employeeIds = employeeRows.map((e) => Number(e.id));
  const empPlaceholders = employeeIds.map(() => "?").join(", ");

  const monthFilterSql =
    months.length > 0
      ? `AND salary_month IN (${months.map(() => "?").join(", ")})`
      : filterYear
        ? "AND salary_month LIKE ?"
        : "";
  const monthFilterParams =
    months.length > 0 ? months : filterYear ? [`${filterYear}-%`] : [];

  const bonusYearSql = filterYear ? "AND bonus_year = ?" : "";
  const bonusParams = filterYear ? [filterYear] : [];

  const incrementMonthSql =
    months.length > 0
      ? `AND effective_month IN (${months.map(() => "?").join(", ")})`
      : filterYear
        ? "AND effective_month LIKE ?"
        : "";

  const [[structureRows], [transferRows], [bonusRows], [incrementRows]] =
    await Promise.all([
      pool.query(
        `SELECT * FROM salary_structures
         WHERE employee_id IN (${empPlaceholders}) ${monthFilterSql}
         ORDER BY salary_month DESC, id DESC`,
        [...employeeIds, ...monthFilterParams]
      ),
      pool.query(
        `SELECT * FROM salary_transfers
         WHERE employee_id IN (${empPlaceholders}) ${monthFilterSql}
         ORDER BY salary_month DESC, id DESC`,
        [...employeeIds, ...monthFilterParams]
      ),
      pool.query(
        `SELECT * FROM salary_bonuses
         WHERE employee_id IN (${empPlaceholders}) ${bonusYearSql}
         ORDER BY bonus_year DESC, id DESC`,
        [...employeeIds, ...bonusParams]
      ),
      pool.query(
        `SELECT * FROM salary_increments
         WHERE employee_id IN (${empPlaceholders}) ${incrementMonthSql}
         ORDER BY effective_month DESC, increment_date DESC, id DESC`,
        [...employeeIds, ...monthFilterParams]
      )
    ]);

  // Determine all target months across transfers & structures for monthly-wise breakdown
  const allDiscoveredMonths = new Set(months);
  for (const r of transferRows) {
    if (r.salary_month) allDiscoveredMonths.add(r.salary_month);
  }
  for (const r of structureRows) {
    if (r.salary_month) allDiscoveredMonths.add(r.salary_month);
  }
  const sortedMonths = [...allDiscoveredMonths].sort((a, b) =>
    a.localeCompare(b)
  );

  // Precompute attendance-based calculated entries for any month that has structures
  const structureMonths = new Set(
    structureRows.map((s) => s.salary_month).filter(Boolean)
  );
  const calculatedByMonthAndEmp = new Map();
  for (const targetMonth of structureMonths) {
    const { allEntries } = await salaryService.computePeriodEntries({
      mode: "monthly",
      month: targetMonth,
      department: cleanDept,
      search: cleanSearch
    });
    const monthMap = new Map();
    for (const entry of allEntries) {
      monthMap.set(String(entry.employeeId), entry);
    }
    calculatedByMonthAndEmp.set(targetMonth, monthMap);
  }

  const empById = new Map(employeeRows.map((e) => [String(e.id), e]));
  const transferByEmpMonth = new Map();
  for (const t of transferRows) {
    transferByEmpMonth.set(`${t.employee_id}::${t.salary_month}`, t);
  }
  const structureByEmpMonth = new Map();
  const latestStructureByEmp = new Map();
  for (const s of structureRows) {
    const empKey = String(s.employee_id);
    if (!latestStructureByEmp.has(empKey)) {
      latestStructureByEmp.set(empKey, s);
    }
    structureByEmpMonth.set(`${empKey}::${s.salary_month}`, s);
  }

  // Build Monthly Wise Salary rows
  const monthlyRows = [];
  for (const targetMonth of sortedMonths) {
    const calcMap = calculatedByMonthAndEmp.get(targetMonth) || new Map();
    for (const emp of employeeRows) {
      const empId = String(emp.id);
      const key = `${empId}::${targetMonth}`;
      const transfer = transferByEmpMonth.get(key);
      const structure = structureByEmpMonth.get(key);
      const calc = calcMap.get(empId);

      if (!transfer && !structure) continue;

      if (transfer) {
        monthlyRows.push({
          salaryMonth: targetMonth,
          employeeId: empId,
          employeeCode: emp.employee_code || "",
          employeeName: emp.name || "",
          departmentName: transfer.department_name || emp.department_name || "",
          designationName: emp.designation_name || "",
          categoryName: emp.category_name || "",
          perHourCharge: Number(transfer.per_hour_charge || 0),
          presentDays: Number(transfer.present_days || 0),
          workedHours: Number(transfer.worked_hours || 0),
          overtimeHours: Number(transfer.overtime_hours || 0),
          regularHours: round2(
            Math.max(
              0,
              Number(transfer.worked_hours || 0) -
                Number(transfer.overtime_hours || 0)
            )
          ),
          regularPay: Number(transfer.regular_pay || 0),
          overtimePay: Number(transfer.overtime_pay || 0),
          allowancesAmount: Number(transfer.allowances_amount || 0),
          pfAmount: Number(transfer.pf_amount || 0),
          deductionsAmount: Number(transfer.deductions_amount || 0),
          netSalary: Number(transfer.net_salary || 0),
          source: transfer.status || "Transferred",
          transferredAt: transfer.transferred_at
            ? new Date(transfer.transferred_at).toISOString().slice(0, 10)
            : ""
        });
      } else if (calc) {
        monthlyRows.push({
          salaryMonth: targetMonth,
          employeeId: empId,
          employeeCode: emp.employee_code || "",
          employeeName: emp.name || "",
          departmentName: calc.departmentName || emp.department_name || "",
          designationName: emp.designation_name || "",
          categoryName: emp.category_name || "",
          perHourCharge: Number(calc.perHourCharge || 0),
          presentDays: Number(calc.presentDays || 0),
          workedHours: Number(calc.workedHours || 0),
          overtimeHours: Number(calc.overtimeHours || 0),
          regularHours: Number(calc.regularHours || 0),
          regularPay: Number(calc.basePay || 0),
          overtimePay: Number(calc.overtimePay || 0),
          allowancesAmount: Number(calc.additionsAmount || 0),
          pfAmount: Number(calc.pfAmount || 0),
          deductionsAmount: Number(calc.deductionsAmount || 0),
          netSalary: Number(calc.netTransferPay || 0),
          source: "Calculated (Pending)",
          transferredAt: ""
        });
      } else if (structure) {
        const hra = Number(structure.hra || 0);
        const allowances = Number(structure.allowances || 0);
        const medical =
          structure.medical_option === "Yes"
            ? Number(structure.medical_amount || 0)
            : 0;
        monthlyRows.push({
          salaryMonth: targetMonth,
          employeeId: empId,
          employeeCode: emp.employee_code || "",
          employeeName: emp.name || "",
          departmentName: emp.department_name || "",
          designationName: emp.designation_name || "",
          categoryName: emp.category_name || "",
          perHourCharge: Number(structure.per_hour_charge || 0),
          presentDays: 0,
          workedHours: 0,
          overtimeHours: 0,
          regularHours: 0,
          regularPay: 0,
          overtimePay: 0,
          allowancesAmount: round2(hra + allowances + medical),
          pfAmount: Number(structure.pf_amount || 0),
          deductionsAmount: Number(structure.deductions || 0),
          netSalary: 0,
          source: `Structure (${structure.status || "Inactive"})`,
          transferredAt: ""
        });
      }
    }
  }

  // Group monthly rows, bonuses, and increments per employee for Sheet 1
  const monthlyByEmp = new Map();
  for (const row of monthlyRows) {
    if (!monthlyByEmp.has(row.employeeId)) monthlyByEmp.set(row.employeeId, []);
    monthlyByEmp.get(row.employeeId).push(row);
  }

  const bonusesByEmp = new Map();
  for (const b of bonusRows) {
    const key = String(b.employee_id);
    if (!bonusesByEmp.has(key)) bonusesByEmp.set(key, []);
    bonusesByEmp.get(key).push(b);
  }

  const incrementsByEmp = new Map();
  for (const inc of incrementRows) {
    const key = String(inc.employee_id);
    if (!incrementsByEmp.has(key)) incrementsByEmp.set(key, []);
    incrementsByEmp.get(key).push(inc);
  }

  const summaryRows = employeeRows.map((emp) => {
    const empId = String(emp.id);
    const struct = latestStructureByEmp.get(empId) || null;
    const empMonths = monthlyByEmp.get(empId) || [];
    const empBonuses = bonusesByEmp.get(empId) || [];
    const empIncrements = incrementsByEmp.get(empId) || [];

    const latestBonus = empBonuses[0] || null;
    const totalBonusAmount = round2(
      empBonuses.reduce((sum, item) => sum + Number(item.bonus_amount || 0), 0)
    );
    const latestIncrement = empIncrements[0] || null;

    const structMedical =
      struct?.medical_option === "Yes"
        ? Number(struct?.medical_amount || 0)
        : 0;
    const structBasic = Number(struct?.basic_salary || 0);
    const structGross = round2(
      structBasic +
        Number(struct?.hra || 0) +
        Number(struct?.allowances || 0) +
        structMedical
    );
    const structNet = round2(
      structGross -
        Number(struct?.deductions || 0) -
        Number(struct?.pf_amount || 0)
    );

    const agg = empMonths.reduce(
      (acc, m) => ({
        presentDays: acc.presentDays + m.presentDays,
        workedHours: round2(acc.workedHours + m.workedHours),
        regularHours: round2(acc.regularHours + m.regularHours),
        overtimeHours: round2(acc.overtimeHours + m.overtimeHours),
        regularPay: round2(acc.regularPay + m.regularPay),
        overtimePay: round2(acc.overtimePay + m.overtimePay),
        allowancesAmount: round2(acc.allowancesAmount + m.allowancesAmount),
        pfAmount: round2(acc.pfAmount + m.pfAmount),
        deductionsAmount: round2(acc.deductionsAmount + m.deductionsAmount),
        netSalary: round2(acc.netSalary + m.netSalary)
      }),
      {
        presentDays: 0,
        workedHours: 0,
        regularHours: 0,
        overtimeHours: 0,
        regularPay: 0,
        overtimePay: 0,
        allowancesAmount: 0,
        pfAmount: 0,
        deductionsAmount: 0,
        netSalary: 0
      }
    );

    const transferStatuses = [...new Set(empMonths.map((m) => m.source))];
    const bonusHistoryText = empBonuses
      .map((b) => `${b.bonus_year}: ${round2(b.bonus_amount)}`)
      .join(" | ");
    const incrementHistoryText = empIncrements
      .map(
        (inc) =>
          `${inc.effective_month}: ${round2(inc.previous_rate)} -> ${round2(inc.new_rate)}`
      )
      .join(" | ");

    return {
      employeeId: empId,
      employeeCode: emp.employee_code || "",
      employeeName: emp.name || "",
      status: emp.status || "",
      departmentName: emp.department_name || "",
      designationName: emp.designation_name || "",
      categoryName: emp.category_name || "",
      contractorName: emp.contractor_name || "",
      mobile: emp.mobile || "",
      email: emp.email || "",
      joiningDate: emp.joining_date || "",
      panNo: emp.pan_no || "",
      aadhaarNo: emp.aadhaar_no || "",
      swipeCardNo: emp.swipe_card_no || "",
      otAllowed: emp.ot_allowed || "Y",
      salaryMonth: struct?.salary_month || "",
      perHourCharge: Number(struct?.per_hour_charge || 0),
      perDaySalary: Number(struct?.per_day_salary || 0),
      basicSalary: structBasic,
      hra: Number(struct?.hra || 0),
      allowances: Number(struct?.allowances || 0),
      medicalAmount: structMedical,
      structurePfAmount: Number(struct?.pf_amount || 0),
      structureDeductions: Number(struct?.deductions || 0),
      structureNetSalary: struct ? structNet : 0,
      monthsCovered: empMonths.length,
      presentDays: agg.presentDays,
      workedHours: agg.workedHours,
      regularHours: agg.regularHours,
      overtimeHours: agg.overtimeHours,
      regularPay: agg.regularPay,
      overtimePay: agg.overtimePay,
      allowancesAmount: agg.allowancesAmount,
      pfAmount: agg.pfAmount,
      deductionsAmount: agg.deductionsAmount,
      netSalary: agg.netSalary,
      transferStatus: transferStatuses.join(", ") || "No Payroll Data",
      latestBonusYear: latestBonus ? Number(latestBonus.bonus_year) : "",
      latestBonusDate: latestBonus?.bonus_date || "",
      latestBonusAmount: latestBonus
        ? Number(latestBonus.bonus_amount || 0)
        : 0,
      totalBonusAmount,
      bonusHistory: bonusHistoryText || "-",
      latestIncrementMonth: latestIncrement?.effective_month || "",
      previousRate: latestIncrement
        ? Number(latestIncrement.previous_rate || 0)
        : 0,
      incrementAmount: latestIncrement
        ? Number(latestIncrement.increment_amount || 0)
        : 0,
      newRate: latestIncrement ? Number(latestIncrement.new_rate || 0) : 0,
      incrementCount: empIncrements.length,
      incrementHistory: incrementHistoryText || "-"
    };
  });

  const bonusReportRows = bonusRows.map((b) => {
    const emp = empById.get(String(b.employee_id)) || {};
    return {
      bonusYear: Number(b.bonus_year),
      employeeCode: emp.employee_code || "",
      employeeName: emp.name || "",
      departmentName: emp.department_name || "",
      bonusDate: b.bonus_date || "",
      bonusAmount: Number(b.bonus_amount || 0),
      remarks: b.remarks || ""
    };
  });

  const incrementReportRows = incrementRows.map((inc) => {
    const emp = empById.get(String(inc.employee_id)) || {};
    return {
      effectiveMonth: inc.effective_month || "",
      employeeCode: emp.employee_code || "",
      employeeName: emp.name || "",
      departmentName: emp.department_name || "",
      incrementDate: inc.increment_date || "",
      previousRate: Number(inc.previous_rate || 0),
      incrementAmount: Number(inc.increment_amount || 0),
      newRate: Number(inc.new_rate || 0),
      remarks: inc.remarks || ""
    };
  });

  return {
    rangeLabel,
    summaryRows,
    monthlyRows,
    bonusRows: bonusReportRows,
    incrementRows: incrementReportRows
  };
}

module.exports = {
  getFullSalaryExcelReportData
};
