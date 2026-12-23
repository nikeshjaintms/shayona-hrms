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

describe("Shift Rosters Module (/api/rosters)", () => {
  let agent;

  beforeAll(async () => {
    await initTestDb();
    await seedStandardTestRbac();
    agent = await createAuthedAgent();
  });

  beforeEach(async () => {
    await clearDomainTables();
  });

  afterAll(async () => {
    await clearRbacTables();
    await closeTestDb();
  });

  it("requires authentication (no token -> 401, wrong token -> 401)", async () => {
    expect((await request(app).get("/api/rosters")).status).toBe(401);
    expect(
      (
        await request(app)
          .get("/api/rosters")
          .set("Cookie", "shayona_token=bad.jwt")
      ).status
    ).toBe(401);
  });

  it("lists empty array (200), filters by month & range, supports pagination, and rejects invalid pagination", async () => {
    const empty = await agent.get("/api/rosters?year=2026&month=12");
    expect(empty.status).toBe(200);
    expect(empty.body.rosters).toEqual([]);

    const empRes = await agent
      .post("/api/employees")
      .send(buildValidEmployee());
    const employeeId = empRes.body.employee.id;

    await agent.post("/api/rosters").send({
      employeeId,
      shiftKey: "morning",
      shiftType: "R",
      shift1: "Morning (06:00 - 14:00)",
      startDate: "2026-12-10",
      endDate: "2026-12-12",
      note: "Range check"
    });

    const decList = await agent.get("/api/rosters?year=2026&month=12");
    expect(decList.status).toBe(200);
    expect(decList.body.rosters).toHaveLength(3);

    const paged = await agent.get(
      "/api/rosters?startDate=2026-12-10&endDate=2026-12-12&limit=2&offset=1"
    );
    expect(paged.status).toBe(200);
    expect(paged.body.rosters.map((r) => r.date)).toEqual([
      "2026-12-11",
      "2026-12-12"
    ]);

    expect((await agent.get("/api/rosters?limit=abc")).status).toBe(400);
  });

  it("creates/upserts rosters (201), updates same date cleanly, and handles 400/404/SQLi", async () => {
    expect((await agent.post("/api/rosters").send({})).status).toBe(400);

    const sqliEmp = await agent.post("/api/rosters").send({
      employeeId: "' OR 1=1 --",
      shiftKey: "morning",
      date: "2026-12-15"
    });
    expect(sqliEmp.status).toBe(400);

    const missingEmp = await agent.post("/api/rosters").send({
      employeeId: 999999,
      shiftKey: "morning",
      date: "2026-12-15"
    });
    expect(missingEmp.status).toBe(404);

    const empRes = await agent
      .post("/api/employees")
      .send(buildValidEmployee());
    const employeeId = empRes.body.employee.id;

    const reversedDates = await agent.post("/api/rosters").send({
      employeeId,
      shiftKey: "morning",
      startDate: "2026-12-20",
      endDate: "2026-12-10"
    });
    expect(reversedDates.status).toBe(400);

    const over62Days = await agent.post("/api/rosters").send({
      employeeId,
      shiftKey: "morning",
      startDate: "2026-01-01",
      endDate: "2026-04-01"
    });
    expect(over62Days.status).toBe(400);

    const longNote = await agent.post("/api/rosters").send({
      employeeId,
      shiftKey: "morning",
      date: "2026-12-15",
      note: "x".repeat(260)
    });
    expect(longNote.status).toBe(400);

    const created = await agent.post("/api/rosters").send({
      employeeId,
      shiftKey: "afternoon",
      shiftType: "R",
      shift1: "Afternoon (14:00 - 22:00)",
      startDate: "2026-12-15",
      endDate: "2026-12-16",
      note: "Special shift (Unit #2)"
    });
    expect(created.status).toBe(201);
    expect(created.body.rosters).toHaveLength(2);
    expect(created.body.rosters[0].shiftKey).toBe("afternoon");

    // Re-upserting same date updates override instead of duplicating
    const overwritten = await agent.post("/api/rosters").send({
      employeeId,
      shiftKey: "night",
      shiftType: "R",
      shift1: "Night (22:00 - 06:00)",
      date: "2026-12-15",
      note: "Updated to night"
    });
    expect(overwritten.status).toBe(201);
    expect(overwritten.body.rosters[0].shiftKey).toBe("night");
  });

  it("deletes roster entries by :id or query params (200) and handles 400/404", async () => {
    const empRes = await agent
      .post("/api/employees")
      .send(buildValidEmployee());
    const employeeId = empRes.body.employee.id;

    const created = await agent.post("/api/rosters").send({
      employeeId,
      shiftKey: "morning",
      startDate: "2026-12-18",
      endDate: "2026-12-19"
    });
    const [first, second] = created.body.rosters;

    expect((await agent.delete("/api/rosters/invalid")).status).toBe(400);
    expect(
      (await agent.delete(`/api/rosters/${encodeURIComponent("' OR 1=1 --")}`))
        .status
    ).toBe(400);
    expect((await agent.delete("/api/rosters/999999")).status).toBe(404);
    expect((await agent.delete("/api/rosters")).status).toBe(400);

    const delById = await agent.delete(`/api/rosters/${first.id}`);
    expect(delById.status).toBe(200);
    expect((await agent.delete(`/api/rosters/${first.id}`)).status).toBe(404);

    const delByQuery = await agent.delete(
      `/api/rosters?employeeId=${employeeId}&date=${second.date}`
    );
    expect(delByQuery.status).toBe(200);

    const delMissingQuery = await agent.delete(
      `/api/rosters?employeeId=${employeeId}&date=${second.date}`
    );
    expect(delMissingQuery.status).toBe(404);
  });

  it("supports backend roster calendar & matrix showing only dates with attendance or overrides", async () => {
    const emptyMatrix = await agent.get(
      "/api/rosters/matrix?year=2026&month=3&page=1&limit=10"
    );
    expect(emptyMatrix.status).toBe(200);
    expect(emptyMatrix.body.employees).toEqual([]);
    expect(emptyMatrix.body.rosters).toEqual([]);
    expect(emptyMatrix.body.pagination).toEqual({
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 1
    });

    const emp1 = await agent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E001",
        name: "Aarav Mehta",
        departmentName: "STAFF",
        shift1: "Morning (06:00 - 14:00)"
      })
    );
    const emp2 = await agent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E002",
        userId: "E002",
        name: "Priya Sharma",
        departmentName: "COATING",
        shiftType: "G",
        shift1: "General (09:00 - 18:00)"
      })
    );

    // Record attendance punches only on Dec 16 & Dec 17 for both employees
    for (const empId of [emp1.body.employee.id, emp2.body.employee.id]) {
      await agent.post("/api/attendance/manual").send({
        employeeId: empId,
        date: "2026-12-16",
        checkIn: "09:00",
        checkOut: "18:00"
      });
      await agent.post("/api/attendance/manual").send({
        employeeId: empId,
        date: "2026-12-17",
        checkIn: "09:00",
        checkOut: "18:00"
      });
    }

    // Add a custom roster override on Dec 11 for Priya
    await agent.post("/api/rosters").send({
      employeeId: emp2.body.employee.id,
      shiftKey: "night",
      date: "2026-12-11",
      note: "Night override"
    });

    // March 2026 has no attendance and no roster overrides -> empty
    const marchMatrix = await agent.get(
      "/api/rosters/matrix?year=2026&month=3&page=1&limit=10"
    );
    expect(marchMatrix.status).toBe(200);
    expect(marchMatrix.body.employees).toEqual([]);
    expect(marchMatrix.body.rosters).toEqual([]);

    const marchCalendar = await agent.get(
      "/api/rosters/calendar?year=2026&month=3"
    );
    expect(marchCalendar.status).toBe(200);
    expect(marchCalendar.body.rosters).toEqual([]);

    // December 2026 page 1 (Aarav) shows ONLY Dec 16 & Dec 17
    const decPage1 = await agent.get(
      "/api/rosters/matrix?year=2026&month=12&page=1&limit=1"
    );
    expect(decPage1.status).toBe(200);
    expect(decPage1.body.employees.map((e) => e.employeeCode)).toEqual([
      "E001"
    ]);
    expect(decPage1.body.rosters.map((r) => r.date)).toEqual([
      "2026-12-16",
      "2026-12-17"
    ]);
    expect(decPage1.body.pagination).toEqual({
      total: 2,
      page: 1,
      limit: 1,
      totalPages: 2
    });

    // Search Priya shows Dec 11 override + Dec 16 & Dec 17 attendance dates
    const decSearch = await agent.get(
      "/api/rosters/matrix?year=2026&month=12&search=Priya&page=1&limit=10"
    );
    expect(decSearch.status).toBe(200);
    expect(decSearch.body.employees.map((e) => e.employeeCode)).toEqual([
      "E002"
    ]);
    expect(decSearch.body.rosters.map((r) => r.date)).toEqual([
      "2026-12-11",
      "2026-12-16",
      "2026-12-17"
    ]);
    expect(decSearch.body.rosters[0].shiftKey).toBe("night");
    expect(decSearch.body.rosters[0].isOverride).toBe(true);
    expect(decSearch.body.rosters[1].shiftKey).toBe("general");
    expect(decSearch.body.rosters[1].isOverride).toBe(false);

    const filteredCalendar = await agent.get(
      `/api/rosters/calendar?year=2026&month=12&employeeId=${emp1.body.employee.id}`
    );
    expect(filteredCalendar.status).toBe(200);
    expect(filteredCalendar.body.rosters.map((r) => r.date)).toEqual([
      "2026-12-16",
      "2026-12-17"
    ]);
  });

  it("hides future attendance-derived shifts while keeping explicit future roster overrides", async () => {
    const empRes = await agent
      .post("/api/employees")
      .send(buildValidEmployee({ employeeCode: "E099", name: "Future Check" }));
    const employeeId = empRes.body.employee.id;

    // Insert a future attendance punch (should NOT appear in calendar/matrix)
    await agent.post("/api/attendance/manual").send({
      employeeId,
      date: "2026-12-28",
      checkIn: "09:00",
      checkOut: "18:00"
    });

    // Insert an explicit future roster override (SHOULD still appear)
    await agent.post("/api/rosters").send({
      employeeId,
      shiftKey: "night",
      date: "2026-12-29",
      note: "Planned night shift"
    });

    const cal = await agent.get(
      `/api/rosters/calendar?year=2026&month=12&employeeId=${employeeId}`
    );
    expect(cal.status).toBe(200);
    expect(cal.body.rosters.map((r) => r.date)).toEqual(["2026-12-29"]);
    expect(cal.body.rosters[0].isOverride).toBe(true);

    const matrix = await agent.get(
      `/api/rosters/matrix?year=2026&month=12&employeeId=${employeeId}&page=1&limit=10`
    );
    expect(matrix.status).toBe(200);
    expect(matrix.body.rosters.map((r) => r.date)).toEqual(["2026-12-29"]);
  });
});
