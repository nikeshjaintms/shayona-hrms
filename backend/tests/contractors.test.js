const {
  app,
  buildValidContractor,
  buildValidEmployee,
  clearDomainTables,
  clearRbacTables,
  closeTestDb,
  createAuthedAgent,
  initTestDb,
  request,
  seedStandardTestRbac
} = require("./testHelper");

describe("Contractors Module (/api/contractors)", () => {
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

  it("requires valid authentication (no token -> 401, wrong token -> 401)", async () => {
    const noToken = await request(app).get("/api/contractors");
    expect(noToken.status).toBe(401);

    const badToken = await request(app)
      .get("/api/contractors")
      .set("Cookie", "shayona_token=bad.token.value");
    expect(badToken.status).toBe(401);
  });

  it("lists empty array (200), supports search & pagination, and rejects invalid pagination", async () => {
    const emptyRes = await agent.get("/api/contractors");
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.success).toBe(true);
    expect(emptyRes.body.contractors).toEqual([]);

    await agent.post("/api/contractors").send(
      buildValidContractor({
        contractorCode: "CON-001",
        contractorName: "Alpha Manpower"
      })
    );
    await agent.post("/api/contractors").send(
      buildValidContractor({
        contractorCode: "CON-002",
        contractorName: "Beta Staffing",
        status: "Inactive"
      })
    );
    await agent.post("/api/contractors").send(
      buildValidContractor({
        contractorCode: "CON-003",
        contractorName: "Gamma Labour"
      })
    );

    const paged = await agent.get("/api/contractors?limit=2&offset=1");
    expect(paged.status).toBe(200);
    expect(paged.body.contractors.map((c) => c.contractorCode)).toEqual([
      "CON-002",
      "CON-003"
    ]);
    expect(paged.body.pagination).toEqual({
      total: 3,
      page: 1,
      limit: 2,
      totalPages: 2
    });
    expect(paged.body.stats).toEqual({
      total: 3,
      active: 2,
      totalAssigned: 0
    });

    const byPage = await agent.get("/api/contractors?page=2&limit=2");
    expect(byPage.status).toBe(200);
    expect(byPage.body.contractors.map((c) => c.contractorCode)).toEqual([
      "CON-003"
    ]);
    expect(byPage.body.pagination).toEqual({
      total: 3,
      page: 2,
      limit: 2,
      totalPages: 2
    });

    const activeSearch = await agent.get(
      "/api/contractors?activeOnly=true&search=Gamma"
    );
    expect(activeSearch.status).toBe(200);
    expect(activeSearch.body.contractors).toHaveLength(1);
    expect(activeSearch.body.contractors[0].contractorCode).toBe("CON-003");

    const badLimit = await agent.get("/api/contractors?limit=-5");
    expect(badLimit.status).toBe(400);
  });

  it("gets contractor by id (200), returns 404 when missing, and rejects invalid/SQLi ids (400)", async () => {
    const created = await agent
      .post("/api/contractors")
      .send(buildValidContractor());
    const id = created.body.contractor.id;

    const found = await agent.get(`/api/contractors/${id}`);
    expect(found.status).toBe(200);
    expect(found.body.contractor.id).toBe(id);

    const notFound = await agent.get("/api/contractors/999999");
    expect(notFound.status).toBe(404);

    const invalidId = await agent.get("/api/contractors/abc");
    expect(invalidId.status).toBe(400);

    const sqliId = await agent.get(
      `/api/contractors/${encodeURIComponent("1 OR 1=1 --")}`
    );
    expect(sqliId.status).toBe(400);
  });

  it("creates contractor (201), rejects missing/invalid/oversized data (400), and blocks duplicate code (409)", async () => {
    const missing = await agent.post("/api/contractors").send({});
    expect(missing.status).toBe(400);

    const tooLong = await agent.post("/api/contractors").send(
      buildValidContractor({
        email: `${"a".repeat(160)}@example.com`
      })
    );
    expect(tooLong.status).toBe(400);

    const sqliPayload = await agent.post("/api/contractors").send(
      buildValidContractor({
        contractorCode: "' OR 1=1 --"
      })
    );
    expect(sqliPayload.status).toBe(400);

    const valid = await agent.post("/api/contractors").send(
      buildValidContractor({
        contractorName: "Shree Sai & Sons (Labour), Co."
      })
    );
    expect(valid.status).toBe(201);
    expect(valid.body.contractor.contractorName).toBe(
      "Shree Sai & Sons (Labour), Co."
    );

    const dup = await agent
      .post("/api/contractors")
      .send(buildValidContractor({ contractorCode: "con-101" }));
    expect(dup.status).toBe(409);
  });

  it("updates contractor & syncs linked employees (200), handles 404/400/409", async () => {
    const c1 = await agent
      .post("/api/contractors")
      .send(buildValidContractor({ contractorCode: "CON-01" }));
    await agent
      .post("/api/contractors")
      .send(buildValidContractor({ contractorCode: "CON-02" }));
    const id = c1.body.contractor.id;

    const empRes = await agent.post("/api/employees").send(
      buildValidEmployee({
        categoryId: "03 - CONTRACTOR",
        contractorId: id
      })
    );
    expect(empRes.status).toBe(201);

    const updated = await agent.put(`/api/contractors/${id}`).send(
      buildValidContractor({
        contractorCode: "CON-01",
        contractorName: "Synced Contractor Name"
      })
    );
    expect(updated.status).toBe(200);
    expect(updated.body.contractor.contractorName).toBe(
      "Synced Contractor Name"
    );

    const empAfter = await agent.get(
      `/api/employees/${empRes.body.employee.id}`
    );
    expect(empAfter.body.employee.contractorName).toBe(
      "Synced Contractor Name"
    );

    expect(
      (await agent.put("/api/contractors/999999").send(buildValidContractor()))
        .status
    ).toBe(404);
    expect(
      (await agent.put(`/api/contractors/${id}`).send({ contractorCode: "X" }))
        .status
    ).toBe(400);
    expect(
      (
        await agent
          .put(`/api/contractors/${id}`)
          .send(buildValidContractor({ contractorCode: "CON-02" }))
      ).status
    ).toBe(409);
  });

  it("assigns/unassigns employees, blocks deletion while assigned (409), then deletes cleanly (200)", async () => {
    const cRes = await agent
      .post("/api/contractors")
      .send(buildValidContractor());
    const contractorId = cRes.body.contractor.id;

    const eRes = await agent.post("/api/employees").send(buildValidEmployee());
    const empId = eRes.body.employee.id;

    const badAssign = await agent
      .post(`/api/contractors/${contractorId}/employees`)
      .send({ employeeIds: [999999] });
    expect(badAssign.status).toBe(404);

    const assign = await agent
      .post(`/api/contractors/${contractorId}/employees`)
      .send({ employeeIds: [empId] });
    expect(assign.status).toBe(200);
    expect(assign.body.employees).toHaveLength(1);

    const empPaged = await agent.get(
      `/api/contractors/${contractorId}/employees?search=Kiran&page=1&limit=5`
    );
    expect(empPaged.status).toBe(200);
    expect(empPaged.body.employees).toHaveLength(1);
    expect(empPaged.body.pagination).toEqual({
      total: 1,
      page: 1,
      limit: 5,
      totalPages: 1
    });

    const conflictDel = await agent.delete(`/api/contractors/${contractorId}`);
    expect(conflictDel.status).toBe(409);

    const unassign = await agent.delete(
      `/api/contractors/${contractorId}/employees/${empId}`
    );
    expect(unassign.status).toBe(200);
    expect(unassign.body.employees).toHaveLength(0);

    const missingUnassign = await agent.delete(
      `/api/contractors/${contractorId}/employees/${empId}`
    );
    expect(missingUnassign.status).toBe(404);

    const okDel = await agent.delete(`/api/contractors/${contractorId}`);
    expect(okDel.status).toBe(200);

    const missingDel = await agent.delete(`/api/contractors/${contractorId}`);
    expect(missingDel.status).toBe(404);
  });
});
