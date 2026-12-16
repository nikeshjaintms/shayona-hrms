const {
  app,
  buildValidEmployee,
  clearDomainTables,
  closeTestDb,
  createAuthedAgent,
  initTestDb,
  request
} = require("./testHelper");

describe("Shift Rosters Module (/api/rosters)", () => {
  let agent;

  beforeAll(async () => {
    await initTestDb();
    agent = await createAuthedAgent();
  });

  beforeEach(async () => {
    await clearDomainTables();
  });

  afterAll(async () => {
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
});
