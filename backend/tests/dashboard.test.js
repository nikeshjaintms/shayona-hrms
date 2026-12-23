const { getPool } = require("../src/config/db");
const {
  app,
  clearDomainTables,
  clearRbacTables,
  closeTestDb,
  createAuthedAgent,
  initTestDb,
  request,
  seedStandardTestRbac
} = require("./testHelper");

describe("Dashboard Analytics API (/api/dashboard/summary)", () => {
  beforeAll(async () => {
    await initTestDb();
    await clearDomainTables();
    await clearRbacTables();
  });

  beforeEach(async () => {
    await clearDomainTables();
    await clearRbacTables();
    const pool = getPool();
    await pool.query("DELETE FROM salary_transfers");
    await seedStandardTestRbac();
  });

  afterAll(async () => {
    await clearDomainTables();
    await clearRbacTables();
    await closeTestDb();
  });

  it("rejects unauthenticated requests with 401", async () => {
    const res = await request(app).get("/api/dashboard/summary");
    expect(res.status).toBe(401);
  });

  it("rejects invalid days query values with 400", async () => {
    const adminAgent = await createAuthedAgent("admin");
    const res = await adminAgent.get("/api/dashboard/summary?days=10");
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/7, 14, or 30/i);
  });

  it("returns distinct admin dashboard payload with system, rbac, locker, workforce, attendance, and payroll", async () => {
    const pool = getPool();
    const [emp1] = await pool.query(
      `INSERT INTO employees
         (employee_code, name, department_name, designation_name, category_name, contractor_name, status, ot_allowed, shift_type, shift1)
       VALUES
         ('0001', 'Sachin Patel', 'Management', 'Staff', 'CONTRACTOR', 'Apex Labour', 'Active', 'Y', 'F', 'NA')`
    );
    const [emp2] = await pool.query(
      `INSERT INTO employees
         (employee_code, name, department_name, designation_name, category_name, status, ot_allowed, shift_type, shift1)
       VALUES
         ('0002', 'Priya Sharma', 'Planning', 'Engineer', 'PERMANENT', 'Active', 'N', 'G', 'General (09:00 - 18:00)')`
    );
    await pool.query(
      `INSERT INTO departments (department_code, department_name, status) VALUES ('DEP-1', 'Management', 'Active')`
    );
    await pool.query(
      `INSERT INTO attendance_punches (employee_id, punch_at, source) VALUES
         (?, '2026-12-21 08:00:00', 'device'),
         (?, '2026-12-21 17:00:00', 'device'),
         (?, '2026-12-21 09:00:00', 'manual')`,
      [emp1.insertId, emp1.insertId, emp2.insertId]
    );
    await pool.query(
      `INSERT INTO salary_transfers
         (employee_id, salary_month, department_name, per_hour_charge, present_days, worked_hours, overtime_hours, regular_pay, overtime_pay, allowances_amount, pf_amount, deductions_amount, net_salary, status)
       VALUES
         (?, '2026-12', 'Management', 160, 25, 200, 10, 32000, 1600, 3000, 1800, 200, 34600, 'Transferred')`,
      [emp1.insertId]
    );

    const adminAgent = await createAuthedAgent("admin");
    const res = await adminAgent.get("/api/dashboard/summary?days=7");

    expect(res.status).toBe(200);
    const { summary } = res.body;
    expect(summary.dashboardVariant).toBe("admin");
    expect(summary.days).toBe(7);
    expect(summary.system.users.total).toBeGreaterThanOrEqual(3);
    expect(summary.system.users.recentLogins.length).toBeGreaterThan(0);
    expect(summary.system.rbac.totalRoles).toBe(3);
    expect(summary.system.rbac.totalPermissions).toBeGreaterThan(10);
    expect(summary.locker).not.toBeNull();
    expect(summary.workforce.total).toBe(2);
    expect(summary.workforce.byDesignation).toHaveLength(2);
    expect(summary.workforce.byContractor).toHaveLength(2);
    expect(summary.masters.departments).toBe(1);
    expect(summary.attendance.trend).toHaveLength(7);
    expect(summary.attendance.singlePunchAlerts).toHaveLength(1);
    expect(summary.payroll.latestMonth.netSalary).toBe(34600);
    expect(summary.payroll.recentTransfers).toHaveLength(1);
  });

  it("returns distinct hr dashboard payload without leaking admin system/user/rbac stats", async () => {
    const pool = getPool();
    const [emp] = await pool.query(
      `INSERT INTO employees
         (employee_code, name, department_name, designation_name, category_name, status, ot_allowed, shift_type, shift1)
       VALUES
         ('SHY-002', 'Priya Sharma', 'Human Resources', 'HR Manager', 'PERMANENT', 'Active', 'N', 'G', 'General (09:00 - 18:00)')`
    );
    await pool.query(
      `INSERT INTO attendance_punches (employee_id, punch_at, source) VALUES
         (?, '2026-12-21 09:00:00', 'device')`,
      [emp.insertId]
    );
    await pool.query(
      `INSERT INTO salary_transfers
         (employee_id, salary_month, department_name, per_hour_charge, present_days, worked_hours, overtime_hours, regular_pay, overtime_pay, allowances_amount, pf_amount, deductions_amount, net_salary, status)
       VALUES
         (?, '2026-12', 'Human Resources', 180, 24, 192, 0, 34560, 0, 3000, 1800, 0, 35760, 'Transferred')`,
      [emp.insertId]
    );

    const hrAgent = await createAuthedAgent("hr");
    const res = await hrAgent.get("/api/dashboard/summary?days=14");

    expect(res.status).toBe(200);
    const { summary } = res.body;
    expect(summary.dashboardVariant).toBe("hr");
    expect(summary.system).toBeNull();
    expect(summary.masters.users).toBeNull();
    expect(summary.masters.roles).toBeNull();
    expect(summary.masters.permissions).toBeNull();
    expect(summary.workforce.total).toBe(1);
    expect(summary.attendance.singlePunchAlerts).toHaveLength(1);
    expect(summary.payroll.recentTransfers).toHaveLength(1);
  });

  it("returns employee dashboard scoped strictly to CASL permissions and own data", async () => {
    const pool = getPool();
    const [empResult] = await pool.query(
      `INSERT INTO employees
         (employee_code, name, department_name, designation_name, category_name, status, ot_allowed, shift_type, shift1)
       VALUES
         ('SHY-104', 'Aarav Mehta', 'Glass Production', 'Operator', 'PERMANENT', 'Active', 'Y', 'G', 'General (09:00 - 18:00)')`
    );
    await pool.query(
      `INSERT INTO attendance_punches (employee_id, punch_at, source) VALUES
         (?, '2026-12-20 09:00:00', 'device'),
         (?, '2026-12-20 18:00:00', 'device')`,
      [empResult.insertId, empResult.insertId]
    );
    await pool.query(
      `INSERT INTO salary_transfers
         (employee_id, salary_month, department_name, per_hour_charge, present_days, worked_hours, overtime_hours, regular_pay, overtime_pay, allowances_amount, pf_amount, deductions_amount, net_salary, status)
       VALUES
         (?, '2026-12', 'Glass Production', 150, 26, 208, 0, 31200, 0, 3000, 1800, 0, 32400, 'Transferred')`,
      [empResult.insertId]
    );

    const empAgent = await createAuthedAgent("employee");
    const seededRes = await empAgent.get("/api/dashboard/summary?days=14");
    expect(seededRes.status).toBe(200);
    expect(seededRes.body.summary.dashboardVariant).toBe("employee");
    expect(seededRes.body.summary.system).toBeNull();
    expect(seededRes.body.summary.attendance).toBeNull();
    expect(seededRes.body.summary.payroll).toBeNull();
    expect(seededRes.body.summary.personal.linked).toBe(true);
    expect(seededRes.body.summary.personal.recentPunches).toHaveLength(1);
    expect(seededRes.body.summary.personal.mySalary).toHaveLength(1);
    expect(seededRes.body.summary.personal.mySalary[0].netSalary).toBe(32400);

    // Strip all RBAC assignments: zero org metrics leak, personal stats remain available
    await clearRbacTables();
    const res = await empAgent.get("/api/dashboard/summary?days=14");

    expect(res.status).toBe(200);
    const { summary } = res.body;
    expect(summary.dashboardVariant).toBe("employee");
    expect(summary.workforce).toBeNull();
    expect(summary.attendance).toBeNull();
    expect(summary.payroll).toBeNull();
    expect(summary.system).toBeNull();
    expect(summary.locker).toBeNull();
    expect(summary.masters.departments).toBeNull();
    expect(summary.masters.designations).toBeNull();
    expect(summary.masters.contractors).toBeNull();
    expect(summary.masters.users).toBeNull();
    expect(summary.personal.linked).toBe(true);
    expect(summary.personal.monthSummary.daysPresent).toBe(1);
    expect(summary.personal.monthSummary.totalWorkHours).toBe("09:00");
  });
});
