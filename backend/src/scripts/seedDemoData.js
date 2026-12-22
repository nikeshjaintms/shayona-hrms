const { connectDatabase, getPool, closePool } = require("../config/db");
const { runMigrations } = require("../config/migrator");
const { logger } = require("../config/logger");
const authService = require("../services/authService");
const salaryService = require("../services/salaryService");
const bonusIncrementService = require("../services/bonusIncrementService");
const SalaryStructureModel = require("../models/SalaryStructureModel");
const SalaryBonusModel = require("../models/SalaryBonusModel");
const {
  validateSalaryPayload
} = require("../utils/validators/salaryValidator");

const SAMPLE_EMPLOYEES = [
  {
    employee_code: "0001",
    name: "SACHIN THAKORBHAI PATEL",
    father_name: "THAKORBHAI PATEL",
    email: "support@rssolutionsindia.com",
    mobile: "9876543210",
    company_id: "01 - Shayona Glass Decor Pvt Ltd",
    company_name: "Shayona Glass Decor Pvt Ltd",
    department_id: "1",
    department_name: "PRODUCTION",
    designation_id: "2",
    designation_name: "Staff",
    category_id: "03 - CONTRACTOR",
    category_name: "CONTRACTOR",
    contractor_name: "Shree Sai Manpower Services",
    ot_allowed: "Y",
    swipe_card_no: "11620670",
    joining_date: "2011-01-01",
    entry_required: "2",
    status: "Active",
    user_id: "0001",
    shift_type: "F",
    shift1: "NA",
    weekly_off1: "SUN",
    weekly_off2: "SUN",
    show_overtime: 1
  },
  {
    employee_code: "0002",
    name: "PRIYA SHARMA",
    father_name: "RAJESH SHARMA",
    email: "hr@shayonaglass.com",
    mobile: "9825011223",
    company_id: "01 - Shayona Glass Decor Pvt Ltd",
    company_name: "Shayona Glass Decor Pvt Ltd",
    department_id: "2",
    department_name: "PLANNING",
    designation_id: "3",
    designation_name: "Production Engnieer",
    category_id: "02 - PERMANENT",
    category_name: "PERMANENT",
    contractor_name: "",
    ot_allowed: "N",
    swipe_card_no: "11620671",
    joining_date: "2022-03-15",
    entry_required: "2",
    status: "Active",
    user_id: "0002",
    shift_type: "G",
    shift1: "General (09:00 - 18:00)",
    weekly_off1: "SUN",
    weekly_off2: "NONE",
    show_overtime: 0
  },
  {
    employee_code: "0003",
    name: "AARAV MEHTA",
    father_name: "KISHOR MEHTA",
    email: "employee@shayonaglass.com",
    mobile: "9898123456",
    company_id: "01 - Shayona Glass Decor Pvt Ltd",
    company_name: "Shayona Glass Decor Pvt Ltd",
    department_id: "2",
    department_name: "PLANNING",
    designation_id: "3",
    designation_name: "Production Engnieer",
    category_id: "02 - PERMANENT",
    category_name: "PERMANENT",
    contractor_name: "",
    ot_allowed: "Y",
    swipe_card_no: "11620672",
    joining_date: "2023-07-10",
    entry_required: "2",
    status: "Active",
    user_id: "0003",
    shift_type: "R",
    shift1: "Morning (06:00 - 14:00)",
    weekly_off1: "SUN",
    weekly_off2: "NONE",
    show_overtime: 1
  }
];

const SEED_MONTHS = ["2026-10", "2026-11", "2026-12"];

async function ensureAdminUserId(pool) {
  const [users] = await pool.query(
    "SELECT id FROM users ORDER BY FIELD(role, 'admin', 'hr', 'employee'), id ASC LIMIT 1"
  );
  if (users[0]) return Number(users[0].id);

  await authService.seedDefaultUsers();
  const [seeded] = await pool.query(
    "SELECT id FROM users ORDER BY FIELD(role, 'admin', 'hr', 'employee'), id ASC LIMIT 1"
  );
  return seeded[0] ? Number(seeded[0].id) : null;
}

async function ensureSampleEmployees(pool) {
  await pool.query(
    `INSERT IGNORE INTO departments (department_code, department_name, status)
     VALUES ('DEP-001', 'PRODUCTION', 'Active'), ('DEP-002', 'PLANNING', 'Active')`
  );
  await pool.query(
    `INSERT IGNORE INTO designations (designation_code, designation_name, status)
     VALUES ('DES-001', 'Staff', 'Active'), ('DES-002', 'Production Engnieer', 'Active')`
  );

  const byCode = new Map();
  for (const emp of SAMPLE_EMPLOYEES) {
    const [existing] = await pool.query(
      "SELECT id, employee_code, name, department_name FROM employees WHERE employee_code = ? LIMIT 1",
      [emp.employee_code]
    );
    if (existing[0]) {
      byCode.set(emp.employee_code, existing[0]);
      continue;
    }

    const [inserted] = await pool.query(
      `INSERT INTO employees (
        employee_code, name, father_name, email, mobile,
        company_id, company_name, department_id, department_name,
        designation_id, designation_name, category_id, category_name,
        contractor_name, ot_allowed, swipe_card_no, joining_date,
        entry_required, status, user_id, shift_type, shift1,
        weekly_off1, weekly_off2, show_overtime
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        emp.employee_code,
        emp.name,
        emp.father_name,
        emp.email,
        emp.mobile,
        emp.company_id,
        emp.company_name,
        emp.department_id,
        emp.department_name,
        emp.designation_id,
        emp.designation_name,
        emp.category_id,
        emp.category_name,
        emp.contractor_name,
        emp.ot_allowed,
        emp.swipe_card_no,
        emp.joining_date,
        emp.entry_required,
        emp.status,
        emp.user_id,
        emp.shift_type,
        emp.shift1,
        emp.weekly_off1,
        emp.weekly_off2,
        emp.show_overtime
      ]
    );
    byCode.set(emp.employee_code, {
      id: inserted.insertId,
      employee_code: emp.employee_code,
      name: emp.name,
      department_name: emp.department_name
    });
  }
  return byCode;
}

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildMonthlyPunchBlueprints() {
  const blueprints = [];
  const todayIso = getTodayIso();

  for (const yearMonth of SEED_MONTHS) {
    const [yearStr, monthStr] = yearMonth.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dt = new Date(Date.UTC(year, month - 1, day));
      const dow = dt.getUTCDay(); // 0 = Sun, 6 = Sat
      if (dow === 0) continue; // Weekly Off (Sunday)

      const isoDate = `${yearMonth}-${String(day).padStart(2, "0")}`;
      if (isoDate > todayIso) continue; // Do not seed future attendance punches
      const satOrdinal = dow === 6 ? Math.ceil(day / 7) : 0;

      // 0001 (Sachin): Mon-Sat (1 leave on day 12), OT enabled on selected days
      if (day !== 12) {
        let times = ["09:00:00", "13:00:00", "13:30:00", "17:30:00"]; // 8h
        if (day % 4 === 0 || isoDate === "2026-12-17") {
          times = ["08:30:00", "12:30:00", "13:00:00", "19:00:00"]; // 10h (2h OT)
        } else if (day % 5 === 0) {
          times = ["08:30:00", "12:30:00", "13:00:00", "18:30:00"]; // 9.5h (1.5h OT)
        }
        blueprints.push({
          code: "0001",
          date: isoDate,
          times,
          source: isoDate === "2026-12-17" ? "manual" : "device"
        });
      }

      // 0002 (Priya): Mon-Fri + 1st/3rd Sat half-day, 2nd/4th Sat off (1 leave on day 23)
      const isSecondOrFourthSat =
        dow === 6 && (satOrdinal === 2 || satOrdinal === 4);
      const isHalfDaySat = dow === 6 && (satOrdinal === 1 || satOrdinal === 3);
      if (!isSecondOrFourthSat && day !== 23) {
        const times = isHalfDaySat
          ? ["09:00:00", "13:00:00"] // 4h half day
          : ["09:00:00", "13:00:00", "14:00:00", "18:00:00"]; // 8h regular
        blueprints.push({
          code: "0002",
          date: isoDate,
          times,
          source: "device"
        });
      }

      // 0003 (Aarav): Mon-Sat (1 leave on day 9), OT enabled, single check-in on 2026-12-17
      if (day !== 9) {
        let times = ["06:00:00", "10:00:00", "10:30:00", "14:30:00"]; // 8h
        if (isoDate === "2026-12-17") {
          times = ["09:00:00"]; // single punch demo for today's Attendance card
        } else if (day % 6 === 0) {
          times = ["06:00:00", "10:00:00", "10:30:00", "16:30:00"]; // 10h (2h OT)
        } else if (day % 3 === 1) {
          times = ["06:00:00", "10:00:00", "10:30:00", "15:30:00"]; // 9h (1h OT)
        }
        blueprints.push({
          code: "0003",
          date: isoDate,
          times,
          source: day % 2 === 0 ? "excel" : "device"
        });
      }
    }
  }

  return blueprints;
}

async function seedAttendancePunches(pool, empMap, importedBy) {
  const punchBlueprints = buildMonthlyPunchBlueprints();
  let inserted = 0;

  for (const item of punchBlueprints) {
    const emp = empMap.get(item.code);
    if (!emp) continue;
    for (const time of item.times) {
      const [result] = await pool.query(
        `INSERT IGNORE INTO attendance_punches (employee_id, punch_at, source, imported_by)
         VALUES (?, ?, ?, ?)`,
        [emp.id, `${item.date} ${time}`, item.source, importedBy]
      );
      inserted += result.affectedRows;
    }
  }
  return inserted;
}

async function seedSalaryStructures(empMap) {
  const baseConfigs = [
    {
      code: "0001",
      rateByMonth: { "2026-10": 150, "2026-11": 150, "2026-12": 150 },
      workingDaysPerMonth: 26,
      workingHoursPerDay: 8,
      hra: 1500,
      allowances: 1000,
      deductions: 200,
      medicalOption: "Yes",
      medicalAmount: 500,
      pfAmount: 1800,
      status: "Active"
    },
    {
      code: "0002",
      rateByMonth: { "2026-10": 180, "2026-11": 180, "2026-12": 180 },
      workingDaysPerMonth: 26,
      workingHoursPerDay: 8,
      hra: 2000,
      allowances: 1200,
      deductions: 0,
      medicalOption: "No",
      medicalAmount: 0,
      pfAmount: 1800,
      status: "Active"
    },
    {
      code: "0003",
      rateByMonth: { "2026-10": 140, "2026-11": 140, "2026-12": 140 },
      workingDaysPerMonth: 26,
      workingHoursPerDay: 8,
      hra: 1200,
      allowances: 800,
      deductions: 100,
      medicalOption: "Yes",
      medicalAmount: 400,
      pfAmount: 1500,
      status: "Active"
    }
  ];

  let inserted = 0;
  for (const salaryMonth of SEED_MONTHS) {
    for (const cfg of baseConfigs) {
      const emp = empMap.get(cfg.code);
      if (!emp) continue;
      const existing = await SalaryStructureModel.findOne({
        employee_id: emp.id,
        salary_month: salaryMonth
      });
      if (existing) continue;

      const { data, error } = validateSalaryPayload({
        employeeId: emp.id,
        department: emp.department_name,
        salaryMonth,
        effectiveDate: `${salaryMonth}-01`,
        salaryType: "Per Hour",
        perHourCharge: cfg.rateByMonth[salaryMonth],
        workingDaysPerMonth: cfg.workingDaysPerMonth,
        workingHoursPerDay: cfg.workingHoursPerDay,
        hra: cfg.hra,
        allowances: cfg.allowances,
        deductions: cfg.deductions,
        medicalOption: cfg.medicalOption,
        medicalAmount: cfg.medicalAmount,
        pfAmount: cfg.pfAmount,
        status: cfg.status
      });
      if (error) {
        throw new Error(
          `Invalid seed salary payload for ${cfg.code} (${salaryMonth}): ${error}`
        );
      }
      await salaryService.createSalary(data);
      inserted += 1;
    }
  }
  return inserted;
}

async function seedBonuses(empMap, createdBy) {
  const bonuses = [
    {
      code: "0001",
      bonusYear: 2025,
      bonusDate: "2025-11-01",
      bonusAmount: 8500,
      remarks: "Diwali & Annual Performance Bonus 2025"
    },
    {
      code: "0002",
      bonusYear: 2025,
      bonusDate: "2025-11-01",
      bonusAmount: 10000,
      remarks: "Diwali & Planning Excellence Bonus 2025"
    },
    {
      code: "0003",
      bonusYear: 2025,
      bonusDate: "2025-11-01",
      bonusAmount: 7500,
      remarks: "Diwali & Attendance Bonus 2025"
    },
    {
      code: "0001",
      bonusYear: 2026,
      bonusDate: "2026-11-10",
      bonusAmount: 9500,
      remarks: "Diwali Bonus 2026"
    },
    {
      code: "0002",
      bonusYear: 2026,
      bonusDate: "2026-11-10",
      bonusAmount: 12000,
      remarks: "Annual Performance Bonus 2026"
    }
  ];

  let inserted = 0;
  for (const item of bonuses) {
    const emp = empMap.get(item.code);
    if (!emp) continue;
    const existing = await SalaryBonusModel.findOne({
      employee_id: emp.id,
      bonus_year: item.bonusYear
    });
    if (existing) continue;

    await bonusIncrementService.createBonus(
      {
        department: emp.department_name,
        employeeId: emp.id,
        bonusYear: item.bonusYear,
        bonusDate: item.bonusDate,
        bonusAmount: item.bonusAmount,
        remarks: item.remarks
      },
      createdBy
    );
    inserted += 1;
  }
  return inserted;
}

async function seedIncrements(pool, empMap, createdBy) {
  const increments = [
    {
      code: "0001",
      effectiveMonth: "2026-06",
      incrementDate: "2026-06-01",
      previousRate: 130,
      incrementAmount: 20,
      remarks: "Mid-year glass production skill upgrade",
      updateStructure: false
    },
    {
      code: "0002",
      effectiveMonth: "2026-06",
      incrementDate: "2026-06-01",
      previousRate: 165,
      incrementAmount: 15,
      remarks: "Mid-year planning appraisal",
      updateStructure: false
    },
    {
      code: "0001",
      effectiveMonth: "2026-12",
      incrementDate: "2026-12-01",
      previousRate: 150,
      incrementAmount: 25,
      remarks: "Annual appraisal & consistent overtime delivery",
      updateStructure: true
    }
  ];

  let inserted = 0;
  for (const item of increments) {
    const emp = empMap.get(item.code);
    if (!emp) continue;
    const [existing] = await pool.query(
      `SELECT id FROM salary_increments
       WHERE employee_id = ? AND effective_month = ? AND increment_date = ?
       LIMIT 1`,
      [emp.id, item.effectiveMonth, item.incrementDate]
    );
    if (existing[0]) continue;

    if (item.updateStructure) {
      await bonusIncrementService.createIncrement(
        {
          department: emp.department_name,
          employeeId: emp.id,
          effectiveMonth: item.effectiveMonth,
          incrementDate: item.incrementDate,
          previousRate: item.previousRate,
          incrementAmount: item.incrementAmount,
          remarks: item.remarks
        },
        createdBy
      );
    } else {
      await pool.query(
        `INSERT INTO salary_increments
         (employee_id, effective_month, increment_date, previous_rate, increment_amount, new_rate, remarks, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          emp.id,
          item.effectiveMonth,
          item.incrementDate,
          item.previousRate,
          item.incrementAmount,
          item.previousRate + item.incrementAmount,
          item.remarks,
          createdBy
        ]
      );
    }
    inserted += 1;
  }
  return inserted;
}

async function syncMonthlySalaryTransfers(pool, empMap, adminUserId) {
  const empIds = [...empMap.values()].map((e) => Number(e.id));
  if (empIds.length === 0) return { synced: 0 };

  let synced = 0;
  for (const targetMonth of SEED_MONTHS) {
    const calc = await salaryService.calculateSalarySummary({
      mode: "monthly",
      month: targetMonth
    });

    for (const entry of calc.entries) {
      if (entry.workedHours <= 0) continue;
      const [existing] = await pool.query(
        `SELECT id, worked_hours, net_salary FROM salary_transfers
         WHERE employee_id = ? AND salary_month = ? LIMIT 1`,
        [Number(entry.employeeId), targetMonth]
      );

      if (existing[0]) {
        const sameHours =
          Number(existing[0].worked_hours) === Number(entry.workedHours);
        const sameNet =
          Number(existing[0].net_salary) === Number(entry.netTransferPay);
        if (sameHours && sameNet) continue;

        await pool.query(
          `UPDATE salary_transfers
           SET department_name = ?, per_hour_charge = ?, present_days = ?,
               worked_hours = ?, overtime_hours = ?, regular_pay = ?,
               overtime_pay = ?, allowances_amount = ?, pf_amount = ?,
               deductions_amount = ?, net_salary = ?, status = 'Transferred',
               transferred_by = ?
           WHERE id = ?`,
          [
            entry.departmentName,
            entry.perHourCharge,
            entry.presentDays,
            entry.workedHours,
            entry.overtimeHours,
            entry.basePay,
            entry.overtimePay,
            entry.additionsAmount,
            entry.pfAmount,
            entry.deductionsAmount,
            entry.netTransferPay,
            adminUserId,
            existing[0].id
          ]
        );
        synced += 1;
      } else {
        await pool.query(
          `INSERT INTO salary_transfers
           (employee_id, salary_month, department_name, per_hour_charge, present_days,
            worked_hours, overtime_hours, regular_pay, overtime_pay, allowances_amount,
            pf_amount, deductions_amount, net_salary, status, transferred_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Transferred', ?)`,
          [
            Number(entry.employeeId),
            targetMonth,
            entry.departmentName,
            entry.perHourCharge,
            entry.presentDays,
            entry.workedHours,
            entry.overtimeHours,
            entry.basePay,
            entry.overtimePay,
            entry.additionsAmount,
            entry.pfAmount,
            entry.deductionsAmount,
            entry.netTransferPay,
            adminUserId
          ]
        );
        synced += 1;
      }
    }
  }
  return { synced };
}

async function seedDemoData() {
  await connectDatabase();
  await runMigrations();

  try {
    const pool = getPool();
    const adminUserId = await ensureAdminUserId(pool);
    const empMap = await ensureSampleEmployees(pool);

    const punchesAdded = await seedAttendancePunches(pool, empMap, adminUserId);
    const structuresAdded = await seedSalaryStructures(empMap);
    const bonusesAdded = await seedBonuses(empMap, adminUserId);
    // Run increments before salary transfers so 2026-12 reflects the updated 175/hr rate
    const incrementsAdded = await seedIncrements(pool, empMap, adminUserId);
    const transferSync = await syncMonthlySalaryTransfers(
      pool,
      empMap,
      adminUserId
    );

    const summary = {
      monthsSeeded: SEED_MONTHS,
      attendancePunchesInserted: punchesAdded,
      salaryStructuresInserted: structuresAdded,
      salaryBonusesInserted: bonusesAdded,
      salaryIncrementsInserted: incrementsAdded,
      salaryTransfersSynced: transferSync.synced
    };

    logger.info(
      summary,
      "Full monthly demo seed completed for Attendance and Salary modules"
    );
    console.log("Seed completed:", JSON.stringify(summary, null, 2));
    return summary;
  } finally {
    await closePool();
  }
}

if (require.main === module) {
  seedDemoData()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error({ err }, "Failed to seed demo data");
      console.error(err);
      process.exit(1);
    });
}

module.exports = { seedDemoData };
