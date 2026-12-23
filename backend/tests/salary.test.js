const ExcelJS = require("exceljs");
const {
  app,
  buildValidEmployee,
  clearDomainTables,
  clearRbacTables,
  closeTestDb,
  createAuthedAgent,
  initTestDb,
  request,
  seedStandardTestRbac
} = require("./testHelper");
const { getPool } = require("../src/config/db");

describe("Salary Module (/api/salary)", () => {
  let agent;

  beforeAll(async () => {
    await initTestDb();
    await seedStandardTestRbac();
    agent = await createAuthedAgent();
  });

  beforeEach(async () => {
    await getPool().query("DELETE FROM salary_bonuses");
    await getPool().query("DELETE FROM salary_increments");
    await getPool().query("DELETE FROM salary_transfers");
    await getPool().query("DELETE FROM salary_structures");
    await clearDomainTables();
  });

  afterAll(async () => {
    await getPool().query("DELETE FROM salary_bonuses");
    await getPool().query("DELETE FROM salary_increments");
    await getPool().query("DELETE FROM salary_transfers");
    await getPool().query("DELETE FROM salary_structures");
    await clearRbacTables();
    await closeTestDb();
  });

  it("requires authentication and validates per-hour salary payloads", async () => {
    expect((await request(app).get("/api/salary")).status).toBe(401);
    const employeeAgent = await createAuthedAgent("employee");
    expect((await employeeAgent.get("/api/salary")).status).toBe(403);
    expect((await employeeAgent.get("/api/salary/calculate")).status).toBe(403);
    expect((await employeeAgent.get("/api/salary/transfers")).status).toBe(403);
    expect(
      (await employeeAgent.get("/api/salary/slip?employeeId=1&month=2026-12"))
        .status
    ).toBe(403);
    expect(
      (
        await employeeAgent.get(
          "/api/salary/slip/pdf?employeeId=1&month=2026-12"
        )
      ).status
    ).toBe(403);
    expect(
      (await employeeAgent.get("/api/salary/report/excel?month=2026-12")).status
    ).toBe(403);
    expect(
      (
        await employeeAgent.get(
          "/api/salary/report/monthly-excel?month=2026-12"
        )
      ).status
    ).toBe(403);

    const empRes = await agent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "SAL01",
        name: "Kiran Patel",
        departmentName: "STAFF"
      })
    );
    const employeeId = empRes.body.employee.id;

    // Missing employeeId -> 400
    expect(
      (await agent.post("/api/salary").send({ perHourCharge: 150 })).status
    ).toBe(400);

    // Missing or non-positive perHourCharge -> 400
    expect(
      (await agent.post("/api/salary").send({ employeeId, perHourCharge: "" }))
        .status
    ).toBe(400);
    expect(
      (await agent.post("/api/salary").send({ employeeId, perHourCharge: 0 }))
        .status
    ).toBe(400);

    // Non-Per Hour salaryType rejected -> 400
    expect(
      (
        await agent.post("/api/salary").send({
          employeeId,
          salaryType: "Monthly",
          perHourCharge: 150
        })
      ).status
    ).toBe(400);

    // Medical Yes without positive amount -> 400
    expect(
      (
        await agent.post("/api/salary").send({
          employeeId,
          perHourCharge: 150,
          medicalOption: "Yes",
          medicalAmount: 0
        })
      ).status
    ).toBe(400);

    // Deductions exceeding gross -> 400
    expect(
      (
        await agent.post("/api/salary").send({
          employeeId,
          perHourCharge: 50,
          workingDaysPerMonth: 20,
          workingHoursPerDay: 8,
          deductions: 15000
        })
      ).status
    ).toBe(400);

    // Employee not belonging to selected department -> 400
    expect(
      (
        await agent.post("/api/salary").send({
          employeeId,
          department: "COATING",
          perHourCharge: 150
        })
      ).status
    ).toBe(400);
  });

  it("supports department filtering, search, pagination, CRUD, and per-hour day/month calculation", async () => {
    const d1 = await agent.post("/api/departments").send({
      DepartmentCode: "DEP-01",
      DepartmentName: "Production",
      status: "Active"
    });
    const d2 = await agent.post("/api/departments").send({
      DepartmentCode: "DEP-02",
      DepartmentName: "Quality",
      status: "Active"
    });
    const desig = await agent.post("/api/designations").send({
      DesignationCode: "DES-01",
      DesignationName: "Operator",
      status: "Active"
    });

    const e1 = await agent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E001",
        name: "Aarav Mehta",
        departmentId: d1.body.department.id,
        departmentName: "Production",
        designationId: desig.body.designation.id,
        designationName: "Operator",
        otAllowed: "Y"
      })
    );
    const e2 = await agent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E002",
        userId: "E002",
        name: "Priya Sharma",
        departmentId: d2.body.department.id,
        departmentName: "Quality",
        designationId: desig.body.designation.id,
        designationName: "Operator",
        otAllowed: "Y"
      })
    );

    const s1 = await agent.post("/api/salary").send({
      department: "Production",
      employeeId: e1.body.employee.id,
      salaryMonth: "2026-12",
      effectiveDate: "2026-12-16",
      perHourCharge: 150,
      workingDaysPerMonth: 26,
      workingHoursPerDay: 8,
      hra: 1000,
      allowances: 500,
      deductions: 500,
      medicalOption: "Yes",
      medicalAmount: 500,
      pfAmount: 700,
      status: "Active"
    });
    expect(s1.status).toBe(201);
    expect(s1.body.salary.salaryMonth).toBe("2026-12");
    expect(s1.body.salary.effectiveDate).toBe("2026-12-16");
    expect(s1.body.salary.salaryType).toBe("Per Hour");
    expect(s1.body.salary.perHourCharge).toBe(150);
    expect(s1.body.salary.computedPerDaySalary).toBe(1200);
    expect(s1.body.salary.basicSalary).toBe(31200);
    expect(s1.body.salary.pfAmount).toBe(700);
    expect(s1.body.salary.netSalary).toBe(32000);

    // Duplicate employee in same month -> 409
    const dup = await agent.post("/api/salary").send({
      employeeId: e1.body.employee.id,
      salaryMonth: "2026-12",
      perHourCharge: 150
    });
    expect(dup.status).toBe(409);

    const s2 = await agent.post("/api/salary").send({
      department: "Quality",
      employeeId: e2.body.employee.id,
      salaryMonth: "2026-12",
      effectiveDate: "2026-12-01",
      perHourCharge: 100,
      status: "Active"
    });
    expect(s2.status).toBe(201);

    // Same employee in a different month succeeds & period filter isolates months
    const s2Nov = await agent.post("/api/salary").send({
      department: "Quality",
      employeeId: e2.body.employee.id,
      salaryMonth: "2026-11",
      effectiveDate: "2026-11-01",
      perHourCharge: 100,
      status: "Active"
    });
    expect(s2Nov.status).toBe(201);

    const novFiltered = await agent.get("/api/salary?salaryMonth=2026-11");
    expect(novFiltered.status).toBe(200);
    expect(novFiltered.body.salaries).toHaveLength(1);
    expect(novFiltered.body.salaries[0].salaryMonth).toBe("2026-11");

    const decFiltered = await agent.get("/api/salary?year=2026&month=12");
    expect(decFiltered.status).toBe(200);
    expect(decFiltered.body.salaries).toHaveLength(2);

    const deptFiltered = await agent.get(
      "/api/salary?department=Quality&salaryMonth=2026-12"
    );
    expect(deptFiltered.status).toBe(200);
    expect(deptFiltered.body.salaries).toHaveLength(1);
    expect(deptFiltered.body.salaries[0].employeeCode).toBe("E002");

    const paged = await agent.get(
      "/api/salary?salaryMonth=2026-12&page=2&limit=1"
    );
    expect(paged.status).toBe(200);
    expect(paged.body.salaries).toHaveLength(1);
    expect(paged.body.pagination).toEqual({
      total: 2,
      page: 2,
      limit: 1,
      totalPages: 2
    });

    // Seed attendance punches and verify day-wise & month-wise strict Per Hour calculation:
    // E001: 2026-12-16 09:00->19:00 (10h * 150 = 1500, OT 2h = 300, regular 8h = 1200)
    // E002: 2026-12-16 09:00->15:00 (6h * 100 = 600), 2026-12-17 09:00->17:00 (8h * 100 = 800)
    const m1 = await agent.post("/api/attendance/manual").send({
      employeeId: e1.body.employee.id,
      date: "2026-12-16",
      punchPairs: [{ checkIn: "09:00", checkOut: "19:00" }]
    });
    expect(m1.status).toBeLessThan(300);
    const m2 = await agent.post("/api/attendance/manual").send({
      employeeId: e2.body.employee.id,
      date: "2026-12-16",
      punchPairs: [{ checkIn: "09:00", checkOut: "15:00" }]
    });
    expect(m2.status).toBeLessThan(300);
    const m3 = await agent.post("/api/attendance/manual").send({
      employeeId: e2.body.employee.id,
      date: "2026-12-17",
      punchPairs: [{ checkIn: "09:00", checkOut: "17:00" }]
    });
    expect(m3.status).toBeLessThan(300);

    const dailyRes = await agent.get(
      "/api/salary/calculate?mode=daily&date=2026-12-16"
    );
    expect(dailyRes.status).toBe(200);
    expect(dailyRes.body.summary.totalEmployees).toBe(2);
    expect(dailyRes.body.summary.presentEmployees).toBe(2);
    expect(dailyRes.body.summary.totalWorkedHours).toBe(16);
    expect(dailyRes.body.summary.totalOvertimePay).toBe(300);
    expect(dailyRes.body.summary.totalPayable).toBe(2100);
    expect(
      dailyRes.body.entries.map((e) => [
        e.employeeCode,
        e.workedHours,
        e.totalPay
      ])
    ).toEqual([
      ["E001", 10, 1500],
      ["E002", 6, 600]
    ]);

    const monthlyRes = await agent.get(
      "/api/salary/calculate?mode=monthly&month=2026-12"
    );
    expect(monthlyRes.status).toBe(200);
    expect(monthlyRes.body.summary.totalWorkedHours).toBe(24);
    expect(monthlyRes.body.summary.totalPayable).toBe(2900);
    const e2Monthly = monthlyRes.body.entries.find(
      (e) => e.employeeCode === "E002"
    );
    expect(e2Monthly.presentDays).toBe(2);
    expect(e2Monthly.workedHours).toBe(14);
    expect(e2Monthly.totalPay).toBe(1400);

    expect(
      (await agent.get("/api/salary/calculate?mode=daily&date=bad-date")).status
    ).toBe(400);
    expect(
      (await agent.get("/api/salary/calculate?mode=monthly&month=2026-13"))
        .status
    ).toBe(400);

    // Seed November attendance too so range transfer covers 2026-11 to 2026-12
    const mNov = await agent.post("/api/attendance/manual").send({
      employeeId: e2.body.employee.id,
      date: "2026-11-20",
      punchPairs: [{ checkIn: "09:00", checkOut: "13:00" }]
    });
    expect(mNov.status).toBeLessThan(300);

    // Invalid range where fromMonth > toMonth -> 400
    expect(
      (
        await agent.post("/api/salary/transfers").send({
          fromMonth: "2026-12",
          toMonth: "2026-11"
        })
      ).status
    ).toBe(400);

    // One-click From Month -> To Month salary transfer based on attendance
    const transferRes = await agent.post("/api/salary/transfers").send({
      fromMonth: "2026-11",
      toMonth: "2026-12"
    });
    expect(transferRes.status).toBe(201);
    expect(transferRes.body.monthsTransferred).toEqual(["2026-11", "2026-12"]);
    expect(transferRes.body.transferredCount).toBe(3);
    expect(transferRes.body.skippedAlreadyTransferred).toBe(0);

    // Running transfer again for same range skips already-transferred records cleanly
    const transferAgain = await agent.post("/api/salary/transfers").send({
      fromMonth: "2026-11",
      toMonth: "2026-12"
    });
    expect(transferAgain.status).toBe(200);
    expect(transferAgain.body.transferredCount).toBe(0);
    expect(transferAgain.body.skippedAlreadyTransferred).toBe(3);

    const listRange = await agent.get(
      "/api/salary/transfers?fromMonth=2026-11&toMonth=2026-12"
    );
    expect(listRange.status).toBe(200);
    expect(listRange.body.transfers).toHaveLength(3);
    // 2026-12: E001 (2300) + E002 (1400) = 3700; 2026-11: E002 (4h*100 = 400) => total 4100
    expect(listRange.body.summary.totalNetTransferred).toBe(4100);
    const tE001 = listRange.body.transfers.find(
      (t) => t.employeeCode === "E001" && t.salaryMonth === "2026-12"
    );
    expect(tE001.workedHours).toBe(10);
    expect(tE001.pfAmount).toBe(700);
    expect(tE001.netSalary).toBe(2300);

    const delTransfer = await agent.delete(`/api/salary/transfers/${tE001.id}`);
    expect(delTransfer.status).toBe(200);

    const del = await agent.delete(`/api/salary/${s1.body.salary.id}`);
    expect(del.status).toBe(200);
  });

  it("shows last year bonus when creating next year bonus and shows last increment when creating future increments", async () => {
    const d1 = await agent.post("/api/departments").send({
      DepartmentCode: "DEP-01",
      DepartmentName: "Production",
      status: "Active"
    });
    const desig = await agent.post("/api/designations").send({
      DesignationCode: "DES-01",
      DesignationName: "Operator",
      status: "Active"
    });
    const emp = await agent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E050",
        name: "Sureshbhai Desai",
        departmentId: d1.body.department.id,
        departmentName: "Production",
        designationId: desig.body.designation.id,
        designationName: "Operator"
      })
    );
    const empId = emp.body.employee.id;

    // Seed initial 2026-12 salary at 130/hr
    await agent.post("/api/salary").send({
      employeeId: empId,
      salaryMonth: "2026-12",
      effectiveDate: "2026-12-01",
      perHourCharge: 130
    });

    // Bonus 2025 -> then check history for 2026 -> add 2026 bonus -> list shows lastYearBonus
    const b2025 = await agent.post("/api/salary/bonuses").send({
      employeeId: empId,
      bonusYear: 2025,
      bonusDate: "2025-11-05",
      bonusAmount: 5000,
      remarks: "Diwali 2025"
    });
    expect(b2025.status).toBe(201);

    const dupBonus = await agent.post("/api/salary/bonuses").send({
      employeeId: empId,
      bonusYear: 2025,
      bonusAmount: 6000
    });
    expect(dupBonus.status).toBe(409);

    const hist2026 = await agent.get(
      `/api/salary/bonuses/history?employeeId=${empId}&year=2026`
    );
    expect(hist2026.status).toBe(200);
    expect(hist2026.body.lastYearBonus).toMatchObject({
      bonusYear: 2025,
      bonusAmount: 5000
    });

    const b2026 = await agent.post("/api/salary/bonuses").send({
      employeeId: empId,
      bonusYear: 2026,
      bonusDate: "2026-11-10",
      bonusAmount: 6500,
      remarks: "Diwali 2026"
    });
    expect(b2026.status).toBe(201);
    expect(b2026.body.bonus.lastYearBonus.bonusAmount).toBe(5000);

    const bonusesList = await agent.get("/api/salary/bonuses?year=2026");
    expect(bonusesList.status).toBe(200);
    expect(bonusesList.body.bonuses).toHaveLength(1);
    expect(bonusesList.body.bonuses[0].lastYearBonus).toMatchObject({
      bonusYear: 2025,
      bonusAmount: 5000
    });

    // First increment in 2026-12 (+20 -> 150)
    const inc1 = await agent.post("/api/salary/increments").send({
      employeeId: empId,
      effectiveMonth: "2026-12",
      incrementDate: "2026-12-17",
      incrementAmount: 20,
      remarks: "Yearly review"
    });
    expect(inc1.status).toBe(201);
    expect(inc1.body.increment.previousRate).toBe(130);
    expect(inc1.body.increment.newRate).toBe(150);
    expect(inc1.body.increment.lastIncrement).toBeNull();

    // History now reports currentPerHourCharge 150 and lastIncrement (+20) before future increment
    const incHist = await agent.get(
      `/api/salary/increments/history?employeeId=${empId}`
    );
    expect(incHist.status).toBe(200);
    expect(incHist.body.currentPerHourCharge).toBe(150);
    expect(incHist.body.lastIncrement).toMatchObject({
      previousRate: 130,
      incrementAmount: 20,
      newRate: 150
    });

    // Second (future) increment in 2027-01 (+30 -> 180)
    const inc2 = await agent.post("/api/salary/increments").send({
      employeeId: empId,
      effectiveMonth: "2027-01",
      incrementDate: "2027-01-01",
      incrementAmount: 30,
      remarks: "Promotion"
    });
    expect(inc2.status).toBe(201);
    expect(inc2.body.increment.previousRate).toBe(150);
    expect(inc2.body.increment.newRate).toBe(180);
    expect(inc2.body.increment.lastIncrement).toMatchObject({
      incrementAmount: 20,
      newRate: 150
    });

    const incList = await agent.get("/api/salary/increments");
    expect(incList.status).toBe(200);
    expect(incList.body.increments).toHaveLength(2);
    expect(incList.body.increments[0].lastIncrement).toMatchObject({
      incrementAmount: 20,
      newRate: 150
    });
  });

  it("generates salary slip JSON and downloadable PDF for transferred/configured months", async () => {
    const d1 = await agent.post("/api/departments").send({
      DepartmentCode: "DEP-01",
      DepartmentName: "Production",
      status: "Active"
    });
    const desig = await agent.post("/api/designations").send({
      DesignationCode: "DES-01",
      DesignationName: "Operator",
      status: "Active"
    });
    const emp = await agent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E099",
        name: "Maheshbhai Patel",
        departmentId: d1.body.department.id,
        departmentName: "Production",
        designationId: desig.body.designation.id,
        designationName: "Operator"
      })
    );
    const empId = emp.body.employee.id;

    await agent.post("/api/salary").send({
      employeeId: empId,
      salaryMonth: "2026-12",
      effectiveDate: "2026-12-01",
      perHourCharge: 150,
      workingHoursPerDay: 8,
      hra: 1000,
      allowances: 500,
      pfAmount: 700,
      deductions: 100
    });

    await agent.post("/api/attendance/manual").send({
      employeeId: empId,
      date: "2026-12-15",
      checkIn: "09:00",
      checkOut: "19:00"
    });

    await agent.post("/api/salary/transfers").send({ month: "2026-12" });

    const slipRes = await agent.get(
      `/api/salary/slip?employeeId=${empId}&month=2026-12`
    );
    expect(slipRes.status).toBe(200);
    expect(slipRes.body.slip.employee.employeeCode).toBe("E099");
    expect(slipRes.body.slip.status).toBe("Transferred");
    // 10 hrs * 150 = 1500 + 1500 additions - 800 deductions/pf = 2200
    expect(slipRes.body.slip.totals.netSalary).toBe(2200);
    expect(slipRes.body.slip.totals.amountInWords).toMatch(
      /Two Thousand Two Hundred/i
    );

    const pdfRes = await agent
      .get(`/api/salary/slip/pdf?employeeId=${empId}&month=2026-12`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers["content-type"]).toContain("application/pdf");
    expect(pdfRes.headers["content-disposition"]).toContain(
      "Salary-Slip-E099-2026-12.pdf"
    );
    expect(pdfRes.body.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    const monthlyPdfRes = await agent
      .get("/api/salary/slip/monthly-pdf?month=2026-12")
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(monthlyPdfRes.status).toBe(200);
    expect(monthlyPdfRes.headers["content-type"]).toContain("application/pdf");
    expect(monthlyPdfRes.headers["content-disposition"]).toContain(
      "Salary-Slips-2026-12.pdf"
    );
    expect(monthlyPdfRes.body.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    const missingSlip = await agent.get(
      `/api/salary/slip?employeeId=${empId}&month=2025-01`
    );
    expect(missingSlip.status).toBe(404);

    // Add bonus and increment so Full Excel Report includes bonus and increment history
    const bonusRes = await agent.post("/api/salary/bonuses").send({
      employeeId: empId,
      bonusYear: 2026,
      bonusDate: "2026-12-10",
      bonusAmount: 5000,
      remarks: "Annual Bonus"
    });
    expect(bonusRes.status).toBe(201);

    const incRes = await agent.post("/api/salary/increments").send({
      employeeId: empId,
      effectiveMonth: "2026-12",
      incrementDate: "2026-12-01",
      incrementAmount: 25,
      remarks: "Merit"
    });
    expect(incRes.status).toBe(201);

    const excelRes = await agent
      .get("/api/salary/report/excel?fromMonth=2026-12&toMonth=2026-12")
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(excelRes.status).toBe(200);
    expect(excelRes.headers["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    expect(excelRes.headers["content-disposition"]).toContain(
      "All-Employees-Full-Report-2026-12.xlsx"
    );

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(excelRes.body);
    expect(workbook.worksheets.map((ws) => ws.name)).toEqual([
      "All Employees Full Report"
    ]);
    const summarySheet = workbook.getWorksheet("All Employees Full Report");
    expect(summarySheet.getRow(2).getCell(2).value).toBe("E099");
    const fullHeaderValues = [];
    summarySheet.getRow(1).eachCell((cell, colNumber) => {
      fullHeaderValues[colNumber] = cell.value;
    });
    const bonusHistoryCol = fullHeaderValues.indexOf("Bonus History");
    const incrementHistoryCol = fullHeaderValues.indexOf("Increment History");
    expect(bonusHistoryCol).toBeGreaterThan(0);
    expect(incrementHistoryCol).toBeGreaterThan(0);
    expect(
      String(summarySheet.getRow(2).getCell(bonusHistoryCol).value)
    ).toContain("5000");
    expect(
      String(summarySheet.getRow(2).getCell(incrementHistoryCol).value)
    ).toContain("2026-12");

    const monthlyExcelRes = await agent
      .get("/api/salary/report/monthly-excel?fromMonth=2026-12&toMonth=2026-12")
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(monthlyExcelRes.status).toBe(200);
    expect(monthlyExcelRes.headers["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    expect(monthlyExcelRes.headers["content-disposition"]).toContain(
      "Monthly-Salary-Report-2026-12.xlsx"
    );

    const monthlyWorkbook = new ExcelJS.Workbook();
    await monthlyWorkbook.xlsx.load(monthlyExcelRes.body);
    expect(monthlyWorkbook.worksheets.map((ws) => ws.name)).toEqual([
      "Monthly Wise Salary"
    ]);
    const monthlySheet = monthlyWorkbook.getWorksheet("Monthly Wise Salary");
    expect(monthlySheet.getRow(2).getCell(2).value).toBe("2026-12");
    expect(monthlySheet.getRow(2).getCell(3).value).toBe("E099");
  });
});
