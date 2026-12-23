const ExcelJS = require("exceljs");
const attendanceService = require("../src/services/attendanceService");
const {
  generatePeriodicAttendanceReportPdf
} = require("../src/utils/periodicReportPdf");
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

function parseWorkbook(response, callback) {
  const chunks = [];
  response.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
  response.on("end", () => callback(null, Buffer.concat(chunks)));
}

describe("Attendance Module (/api/attendance)", () => {
  let adminAgent;
  let hrAgent;
  let employeeAgent;

  beforeAll(async () => {
    await initTestDb();
    await seedStandardTestRbac();
    adminAgent = await createAuthedAgent("admin");
    hrAgent = await createAuthedAgent("hr");
    employeeAgent = await createAuthedAgent("employee");
  });

  beforeEach(async () => {
    await clearDomainTables();
  });

  afterAll(async () => {
    await clearRbacTables();
    await closeTestDb();
  });

  it("requires authentication and restricts imports to HR/admin", async () => {
    expect(
      (await request(app).get("/api/attendance?date=2026-12-01")).status
    ).toBe(401);
    expect(
      (await request(app).get("/api/attendance/template?date=2026-12-01"))
        .status
    ).toBe(401);
    expect(
      (await request(app).post("/api/attendance/import-workbook")).status
    ).toBe(401);
    expect(
      (
        await request(app).get(
          "/api/attendance/punches?employeeId=1&date=2026-12-01"
        )
      ).status
    ).toBe(401);
    expect(
      (await employeeAgent.post("/api/attendance/import").send({})).status
    ).toBe(403);
    expect(
      (await employeeAgent.get("/api/attendance/template?date=2026-12-01"))
        .status
    ).toBe(403);
    expect(
      (await employeeAgent.post("/api/attendance/import-workbook")).status
    ).toBe(403);
    expect(
      (
        await employeeAgent.patch("/api/attendance/punches/1").send({
          date: "2026-12-01",
          time: "09:00"
        })
      ).status
    ).toBe(403);
    expect(
      (await employeeAgent.delete("/api/attendance/punches/1")).status
    ).toBe(403);
    expect(
      (
        await employeeAgent.delete(
          "/api/attendance/punches/pair?punchInId=1&punchOutId=2"
        )
      ).status
    ).toBe(403);
    expect(
      (
        await employeeAgent.delete(
          "/api/attendance/punches?employeeId=1&date=2026-12-01"
        )
      ).status
    ).toBe(403);
    expect(
      (await employeeAgent.get("/api/attendance?date=2026-12-01")).status
    ).toBe(403);
    expect(
      (
        await employeeAgent
          .post("/api/attendance/manual")
          .send({ date: "2026-12-01", checkIn: "08:00" })
      ).status
    ).toBe(403);
  });

  it("downloads a workbook for all employees with punch pairs and break formulas", async () => {
    const activeEmployee = await adminAgent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E-TEMPLATE-1",
        email: "template1@example.com",
        swipeCardNo: "CARD-TEMPLATE-1",
        name: "Active Employee",
        designationName: "Operator",
        departmentName: "Production",
        status: "Active"
      })
    );
    expect(activeEmployee.status).toBe(201);
    const resignedEmployee = await adminAgent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E-TEMPLATE-2",
        email: "template2@example.com",
        swipeCardNo: "CARD-TEMPLATE-2",
        name: "Resigned Employee",
        designationName: "Supervisor",
        departmentName: "Packing",
        status: "Resigned",
        resignDateEnabled: true,
        resignDate: "2026-01-01"
      })
    );
    expect(resignedEmployee.status).toBe(201);

    const response = await hrAgent
      .get("/api/attendance/template?date=2026-12-01")
      .buffer(true)
      .parse(parseWorkbook);
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    expect(response.headers["content-disposition"]).toContain(
      "attendance-template-2026-12-01.xlsx"
    );

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(response.body);
    const worksheet = workbook.getWorksheet("Attendance");
    expect(worksheet.getRow(1).values.slice(1)).toEqual([
      "Date",
      "Employee Code",
      "Employee Name",
      "Designation",
      "Department",
      "Punch In 1",
      "Punch Out 1",
      "Punch In 2",
      "Punch Out 2",
      "Punch In 3",
      "Punch Out 3",
      "Punch In 4",
      "Punch Out 4",
      "Break Out",
      "Break In",
      "Total Break Duration"
    ]);
    expect(worksheet.rowCount).toBe(3);
    expect(worksheet.getRow(2).values.slice(1, 6)).toEqual([
      "2026-12-01",
      "E-TEMPLATE-1",
      "Active Employee",
      "Operator",
      "Production"
    ]);
    expect(worksheet.getRow(3).values.slice(1, 6)).toEqual([
      "2026-12-01",
      "E-TEMPLATE-2",
      "Resigned Employee",
      "Supervisor",
      "Packing"
    ]);
    expect(worksheet.getCell("N2").value.formula).toContain('G2<>""');
    expect(worksheet.getCell("O2").value.formula).toContain('H2<>""');
    expect(worksheet.getCell("P2").value.formula).toContain("MOD(H2-G2,1)");
    expect(worksheet.getCell("P2").value.formula).toContain("MOD(J2-I2,1)");
    expect(worksheet.getCell("P2").value.formula).toContain("MOD(L2-K2,1)");
  });

  it("imports punch times from the downloaded workbook and ignores duplicates", async () => {
    const employee = await adminAgent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E-IMPORT-1",
        email: "workbook-import@example.com",
        swipeCardNo: "CARD-WORKBOOK-1"
      })
    );
    expect(employee.status).toBe(201);

    const template = await hrAgent
      .get("/api/attendance/template?date=2026-12-01")
      .buffer(true)
      .parse(parseWorkbook);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(template.body);
    const worksheet = workbook.getWorksheet("Attendance");
    worksheet.getCell("F2").value = 8 / 24;
    worksheet.getCell("G2").value = 12 / 24;
    worksheet.getCell("H2").value = 12.5 / 24;
    worksheet.getCell("I2").value = 15 / 24;
    worksheet.getCell("J2").value = 15.25 / 24;
    worksheet.getCell("K2").value = 17 / 24;
    const invalidRow = worksheet.addRow([]);
    invalidRow.getCell("A").value = "2026-12-01";
    invalidRow.getCell("B").value = "UNKNOWN";
    invalidRow.getCell("F").value = "08:00";
    const workbookBuffer = Buffer.from(await workbook.xlsx.writeBuffer());

    const imported = await hrAgent
      .post("/api/attendance/import-workbook")
      .attach("attendanceWorkbook", workbookBuffer, "attendance.xlsx");
    expect(imported.status).toBe(200);
    expect(imported.body).toMatchObject({
      imported: 6,
      duplicates: 0,
      skipped: 1,
      errorCount: 1
    });
    expect(imported.body.errors[0]).toMatchObject({
      rowNumber: 3,
      message: "Employee code was not found"
    });

    const daily = await hrAgent.get("/api/attendance?date=2026-12-01");
    expect(daily.body.attendance[0]).toMatchObject({
      employeeCode: "E-IMPORT-1",
      punchCount: 6,
      manualPunchCount: 0,
      excelPunchCount: 6,
      firstPunch: "08:00:00",
      lastPunch: "17:00:00"
    });
    const punchList = await hrAgent.get(
      `/api/attendance/punches?employeeId=${employee.body.employee.id}&date=2026-12-01`
    );
    expect(
      punchList.body.punches.every((punch) => punch.source === "excel")
    ).toBe(true);

    const repeated = await hrAgent
      .post("/api/attendance/import-workbook")
      .attach("attendanceWorkbook", workbookBuffer, "attendance.xlsx");
    expect(repeated.status).toBe(200);
    expect(repeated.body).toMatchObject({
      imported: 0,
      duplicates: 6,
      skipped: 1
    });

    const invalidFile = await hrAgent
      .post("/api/attendance/import-workbook")
      .attach("attendanceWorkbook", Buffer.from("not an xlsx"), "invalid.xlsx");
    expect(invalidFile.status).toBe(400);
  });

  it("imports mapped device punches, ignores duplicates, reports bad rows, and summarizes a day", async () => {
    await adminAgent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E001",
        swipeCardNo: "CARD-1001"
      })
    );

    const csv = [
      "Card Number,Punch Time",
      "CARD-1001,2026-12-01 08:00:00",
      "CARD-1001,2026-12-01 17:00:00",
      "CARD-1001,2026-12-01 08:00:00",
      "UNKNOWN,2026-12-01 09:00:00",
      "CARD-1001,not-a-timestamp"
    ].join("\n");
    const imported = await hrAgent
      .post("/api/attendance/import")
      .field("employeeColumn", "Card Number")
      .field("timestampColumn", "Punch Time")
      .field("identifierType", "swipeCardNo")
      .field("dateFormat", "YMD")
      .attach("attendanceCsv", Buffer.from(csv), "attendance.csv");

    expect(imported.status).toBe(200);
    expect(imported.body).toMatchObject({
      imported: 2,
      duplicates: 1,
      skipped: 2,
      errorCount: 2
    });
    expect(imported.body.errors).toHaveLength(2);

    const repeated = await adminAgent
      .post("/api/attendance/import")
      .field("employeeColumn", "Card Number")
      .field("timestampColumn", "Punch Time")
      .field("identifierType", "swipeCardNo")
      .field("dateFormat", "YMD")
      .attach(
        "attendanceCsv",
        Buffer.from(
          [
            "Card Number,Punch Time",
            "CARD-1001,2026-12-01 08:00:00",
            "CARD-1001,2026-12-01 17:00:00"
          ].join("\n")
        ),
        "attendance.csv"
      );
    expect(repeated.status).toBe(200);
    expect(repeated.body).toMatchObject({ imported: 0, duplicates: 2 });

    const daily = await adminAgent.get("/api/attendance?date=2026-12-01");
    expect(daily.status).toBe(200);
    expect(daily.body.attendance).toHaveLength(1);
    expect(daily.body.attendance[0]).toMatchObject({
      employeeCode: "E001",
      punchCount: 2,
      firstPunch: "08:00:00",
      lastPunch: "17:00:00"
    });
    expect(daily.body.stats).toEqual({
      employeesPresent: 1,
      totalPunches: 2,
      singlePunchEmployees: 0
    });
    expect(daily.body.pagination.total).toBe(1);
  });

  it("adds manual punches without replacing device records and handles overnight check-out", async () => {
    const employee = await adminAgent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E002",
        swipeCardNo: "CARD-1002"
      })
    );
    const employeeId = employee.body.employee.id;
    await hrAgent
      .post("/api/attendance/import")
      .field("employeeColumn", "Employee Code")
      .field("timestampColumn", "Punch Time")
      .field("identifierType", "employeeCode")
      .field("dateFormat", "YMD")
      .attach(
        "attendanceCsv",
        Buffer.from("Employee Code,Punch Time\nE002,2026-12-01 08:00:00"),
        "attendance.csv"
      );

    const manual = await hrAgent.post("/api/attendance/manual").send({
      employeeId,
      date: "2026-12-01",
      checkIn: "08:00",
      checkOut: "17:00"
    });
    expect(manual.status).toBe(200);
    expect(manual.body).toMatchObject({ created: 1, duplicates: 1 });

    const daily = await hrAgent.get("/api/attendance?date=2026-12-01");
    expect(daily.body.attendance[0]).toMatchObject({
      punchCount: 2,
      manualPunchCount: 1,
      firstPunch: "08:00:00",
      lastPunch: "17:00:00"
    });

    const multipleManual = await hrAgent.post("/api/attendance/manual").send({
      employeeId,
      date: "2026-12-01",
      punchPairs: [
        { checkIn: "09:00", checkOut: "12:00" },
        { checkIn: "13:00", checkOut: "17:30" }
      ]
    });
    expect(multipleManual.status).toBe(200);
    expect(multipleManual.body).toMatchObject({
      created: 4,
      duplicates: 0
    });

    const updatedDaily = await hrAgent.get("/api/attendance?date=2026-12-01");
    expect(updatedDaily.body.attendance[0]).toMatchObject({
      punchCount: 6,
      manualPunchCount: 5,
      firstPunch: "08:00:00",
      lastPunch: "17:30:00"
    });

    const punchList = await hrAgent.get(
      `/api/attendance/punches?employeeId=${employeeId}&date=2026-12-01`
    );
    expect(punchList.status).toBe(200);
    expect(punchList.body.punches).toHaveLength(6);
    const punchToEdit = punchList.body.punches.find(
      (punch) => punch.time === "09:00:00"
    );
    const editedPunch = await hrAgent
      .patch(`/api/attendance/punches/${punchToEdit.id}`)
      .send({ date: "2026-12-01", time: "09:30" });
    expect(editedPunch.status).toBe(200);
    expect(editedPunch.body.updated).toBe(true);

    const duplicatePunch = await hrAgent
      .patch(`/api/attendance/punches/${punchToEdit.id}`)
      .send({ date: "2026-12-01", time: "12:00" });
    expect(duplicatePunch.status).toBe(409);

    const deletedPunch = await hrAgent.delete(
      `/api/attendance/punches/${punchToEdit.id}`
    );
    expect(deletedPunch.status).toBe(200);
    expect(deletedPunch.body.deleted).toBe(true);
    expect(
      (await hrAgent.delete(`/api/attendance/punches/${punchToEdit.id}`)).status
    ).toBe(404);

    const outOfOrder = await hrAgent.post("/api/attendance/manual").send({
      employeeId,
      date: "2026-12-01",
      punchPairs: [
        { checkIn: "09:00", checkOut: "12:00" },
        { checkIn: "11:00", checkOut: "17:00" }
      ]
    });
    expect(outOfOrder.status).toBe(400);

    expect(
      (
        await hrAgent.post("/api/attendance/manual").send({
          employeeId,
          date: "2026-12-01"
        })
      ).status
    ).toBe(400);
    expect(
      (
        await hrAgent.post("/api/attendance/manual").send({
          employeeId,
          date: "2026-12-01",
          checkIn: "22:00",
          checkOut: "06:00"
        })
      ).status
    ).toBe(400);

    const overnight = await hrAgent.post("/api/attendance/manual").send({
      employeeId,
      date: "2026-12-02",
      checkIn: "22:00",
      checkOut: "06:00",
      checkOutNextDay: true
    });
    expect(overnight.status).toBe(200);
    expect(overnight.body.created).toBe(2);
    const nextDay = await hrAgent.get("/api/attendance?date=2026-12-03");
    expect(nextDay.body.attendance[0]).toMatchObject({
      punchCount: 1,
      manualPunchCount: 1,
      firstPunch: "06:00:00",
      lastPunch: "06:00:00"
    });

    const multiPairOvernight = await hrAgent
      .post("/api/attendance/manual")
      .send({
        employeeId,
        date: "2026-12-04",
        punchPairs: [
          { checkIn: "20:00", checkOut: "23:00" },
          { checkIn: "23:30", checkOut: "06:00" }
        ],
        checkOutNextDay: true
      });
    expect(multiPairOvernight.status).toBe(200);
    expect(multiPairOvernight.body.created).toBe(4);
    const multiPairNextDay = await hrAgent.get(
      "/api/attendance?date=2026-12-05"
    );
    expect(multiPairNextDay.body.attendance[0]).toMatchObject({
      punchCount: 1,
      firstPunch: "06:00:00",
      lastPunch: "06:00:00"
    });
  });

  it("rejects invalid date ranges, pagination, and import mappings", async () => {
    expect(
      (await adminAgent.get("/api/attendance?date=2026-02-30")).status
    ).toBe(400);
    expect(
      (await adminAgent.get("/api/attendance/template?date=2026-02-30")).status
    ).toBe(400);
    expect(
      (await adminAgent.get("/api/attendance?date=2026-12-01&limit=abc")).status
    ).toBe(400);

    const invalidMapping = await adminAgent
      .post("/api/attendance/import")
      .field("employeeColumn", "Missing")
      .field("timestampColumn", "Time")
      .field("identifierType", "swipeCardNo")
      .field("dateFormat", "YMD")
      .attach(
        "attendanceCsv",
        Buffer.from("Badge,Time\nCARD-1001,2026-12-01 08:00"),
        "attendance.csv"
      );
    expect(invalidMapping.status).toBe(400);

    const noRecords = await adminAgent
      .post("/api/attendance/import")
      .field("employeeColumn", "Badge")
      .field("timestampColumn", "Time")
      .field("identifierType", "swipeCardNo")
      .field("dateFormat", "YMD")
      .attach("attendanceCsv", Buffer.from("Badge,Time"), "attendance.csv");
    expect(noRecords.status).toBe(400);
  });

  it("deletes consecutive punch pairs and all punches for the selected date", async () => {
    const employee = await adminAgent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E-DELETE-PAIRS",
        swipeCardNo: "CARD-DELETE-PAIRS"
      })
    );
    const employeeId = employee.body.employee.id;
    await hrAgent.post("/api/attendance/manual").send({
      employeeId,
      date: "2026-12-01",
      punchPairs: [
        { checkIn: "08:00", checkOut: "12:00" },
        { checkIn: "13:00", checkOut: "17:00" }
      ]
    });
    await hrAgent.post("/api/attendance/manual").send({
      employeeId,
      date: "2026-12-02",
      punchPairs: [{ checkIn: "09:00", checkOut: "18:00" }]
    });

    const initialPunchList = await hrAgent.get(
      `/api/attendance/punches?employeeId=${employeeId}&date=2026-12-01`
    );
    const punchRecords = initialPunchList.body.punches;
    expect(punchRecords).toHaveLength(4);

    const invalidPair = await hrAgent.delete(
      `/api/attendance/punches/pair?punchInId=${punchRecords[0].id}&punchOutId=${punchRecords[2].id}`
    );
    expect(invalidPair.status).toBe(400);

    const deletedPair = await hrAgent.delete(
      `/api/attendance/punches/pair?punchInId=${punchRecords[0].id}&punchOutId=${punchRecords[1].id}`
    );
    expect(deletedPair.status).toBe(200);
    expect(deletedPair.body).toMatchObject({
      deletedCount: 2,
      message: "Punch-in and punch-out pair deleted"
    });

    const deletedAll = await hrAgent.delete(
      `/api/attendance/punches?employeeId=${employeeId}&date=2026-12-01`
    );
    expect(deletedAll.status).toBe(200);
    expect(deletedAll.body.deletedCount).toBe(2);
    const remainingDay = await hrAgent.get(
      `/api/attendance/punches?employeeId=${employeeId}&date=2026-12-02`
    );
    expect(remainingDay.body.punches).toHaveLength(2);
  });

  it("generates periodic attendance report data and PDF download", async () => {
    expect(
      (
        await request(app).get(
          "/api/attendance/periodic-report/pdf?fromDate=2026-11-01&toDate=2026-11-30"
        )
      ).status
    ).toBe(401);
    expect(
      (
        await employeeAgent.get(
          "/api/attendance/periodic-report/pdf?fromDate=2026-11-01&toDate=2026-11-30"
        )
      ).status
    ).toBe(403);
    expect(
      (
        await hrAgent.get(
          "/api/attendance/periodic-report/pdf?fromDate=2026-11-30&toDate=2026-11-01"
        )
      ).status
    ).toBe(400);
    expect(
      (
        await hrAgent.get(
          "/api/attendance/periodic-report/pdf?fromDate=2026-11-01&toDate=2026-11-30"
        )
      ).status
    ).toBe(404);

    const empRes = await adminAgent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "0001",
        email: "sachin@example.com",
        swipeCardNo: "CARD-0001",
        name: "Sachin Thakorbhai Patel",
        departmentName: "STAFF",
        shift1: "NA"
      })
    );
    expect(empRes.status).toBe(201);
    const employeeId = empRes.body.employee.id;

    await hrAgent.post("/api/attendance/manual").send({
      employeeId,
      date: "2026-11-02",
      punchPairs: [{ checkIn: "06:21", checkOut: "18:40" }]
    });
    await hrAgent.post("/api/attendance/manual").send({
      employeeId,
      date: "2026-11-03",
      punchPairs: [{ checkIn: "06:31", checkOut: "18:30" }]
    });
    await hrAgent.post("/api/attendance/manual").send({
      employeeId,
      date: "2026-11-04",
      punchPairs: [{ checkIn: "22:00", checkOut: "06:00" }],
      checkOutNextDay: true
    });

    const reportData = await attendanceService.getPeriodicAttendanceReportData({
      fromDate: "2026-11-01",
      toDate: "2026-11-30",
      employeeId
    });
    expect(reportData.reports).toHaveLength(1);
    expect(reportData.reports[0]).toMatchObject({
      companyName: "Shayona Glass Decor Pvt Ltd",
      totalWrkHrs: "32:18"
    });
    expect(reportData.reports[0].rows).toEqual([
      expect.objectContaining({
        dateTm: "02/11/2026",
        inTime: "06.21",
        outTime: "18.40",
        shift: "NA",
        inDate: "02/11/2026",
        outDate: "02/11/2026",
        wrkHrs: "12.19",
        status: ""
      }),
      expect.objectContaining({
        dateTm: "03/11/2026",
        inTime: "06.31",
        outTime: "18.30",
        shift: "NA",
        inDate: "03/11/2026",
        outDate: "03/11/2026",
        wrkHrs: "11.59",
        status: ""
      }),
      expect.objectContaining({
        dateTm: "04/11/2026",
        inTime: "22.00",
        outTime: "06.00",
        shift: "NA",
        inDate: "04/11/2026",
        outDate: "05/11/2026",
        wrkHrs: "08.00",
        status: ""
      })
    ]);

    const pdfRes = await hrAgent
      .get(
        `/api/attendance/periodic-report/pdf?fromDate=2026-11-01&toDate=2026-11-30&employeeId=${employeeId}`
      )
      .buffer(true)
      .parse(parseWorkbook);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers["content-type"]).toContain("application/pdf");
    expect(pdfRes.headers["content-disposition"]).toContain(
      "Periodic-Report-0001-2026-11-01_to_2026-11-30.pdf"
    );
    expect(pdfRes.body.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(
      pdfRes.body.toString("latin1").match(/\/Type \/Page\b/g)
    ).toHaveLength(1);

    const longShiftPdf = await generatePeriodicAttendanceReportPdf([
      {
        companyName: "Shayona Glass Decor Pvt Ltd",
        fromDateDmy: "01/12/2026",
        toDateDmy: "18/12/2026",
        employee: {
          employeeCode: "0002",
          name: "Priya Sharma",
          departmentName: "HR & ADMIN"
        },
        rows: [
          {
            dateTm: "01/12/2026",
            inTime: "09.00",
            outTime: "18.00",
            shift: "General (09:00 - 18:00)",
            inDate: "01/12/2026",
            outDate: "01/12/2026",
            wrkHrs: "08.00",
            status: ""
          }
        ],
        totalWrkHrs: "08:00"
      }
    ]);
    expect(
      longShiftPdf.toString("latin1").match(/\/Type \/Page\b/g)
    ).toHaveLength(1);
  });

  it("returns only the logged-in employee's own attendance on GET /api/attendance/me", async () => {
    const hrAgent = await createAuthedAgent("hr");
    const empAgent = await createAuthedAgent("employee");

    // Linked employee matching TEST_USERS.employee (email: employee@shayonaglass.com)
    const ownEmp = await hrAgent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "SHY-104",
        userId: "SHY-104",
        name: "Aarav Mehta",
        email: "employee@shayonaglass.com"
      })
    );
    const otherEmp = await hrAgent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "SHY-205",
        userId: "SHY-205",
        name: "Other Worker",
        email: "other@shayonaglass.com"
      })
    );

    await hrAgent.post("/api/attendance/manual").send({
      employeeId: ownEmp.body.employee.id,
      date: "2026-12-10",
      checkIn: "09:00",
      checkOut: "18:00"
    });
    await hrAgent.post("/api/attendance/manual").send({
      employeeId: ownEmp.body.employee.id,
      date: "2026-12-11",
      checkIn: "09:15"
    });
    await hrAgent.post("/api/attendance/manual").send({
      employeeId: otherEmp.body.employee.id,
      date: "2026-12-10",
      checkIn: "08:00",
      checkOut: "17:00"
    });

    // Even if query string tries to spoof another employeeId, endpoint stays scoped to req.user
    const res = await empAgent.get(
      `/api/attendance/me?month=2026-12&employeeId=${otherEmp.body.employee.id}`
    );
    expect(res.status).toBe(200);
    expect(res.body.linked).toBe(true);
    expect(res.body.employee.employeeCode).toBe("SHY-104");
    expect(res.body.rows).toHaveLength(2);
    expect(res.body.summary).toMatchObject({
      daysPresent: 2,
      totalPunches: 3,
      singlePunchDays: 1,
      totalMinutes: 540,
      totalWorkHours: "09:00"
    });

    expect(
      (await empAgent.get("/api/attendance/me?month=invalid")).status
    ).toBe(400);
  });
});
