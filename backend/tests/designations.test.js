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

describe("Designations Module (/api/designations)", () => {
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

  it("lists designations and creates/updates/deletes a designation", async () => {
    const empty = await agent.get("/api/designations");
    expect(empty.status).toBe(200);
    expect(empty.body.designations).toEqual([]);

    const created = await agent.post("/api/designations").send({
      DesignationCode: "des-001",
      DesignationName: "Production Operator",
      status: "Active"
    });
    expect(created.status).toBe(201);
    const id = created.body.designation.id;
    expect(created.body.designation.DesignationCode).toBe("DES-001");

    const updated = await agent.put(`/api/designations/${id}`).send({
      DesignationCode: "DES-001",
      DesignationName: "Senior Production Operator",
      status: "Active"
    });
    expect(updated.status).toBe(200);
    expect(updated.body.designation.DesignationName).toBe(
      "Senior Production Operator"
    );

    const listed = await agent.get("/api/designations?search=Senior");
    expect(listed.status).toBe(200);
    expect(listed.body.designations).toHaveLength(1);

    const removed = await agent.delete(`/api/designations/${id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.designation.id).toBe(id);
    expect((await agent.get("/api/designations")).body.designations).toEqual(
      []
    );
  });

  it("assigns employees, returns counts, and prevents deleting an assigned designation", async () => {
    const created = await agent.post("/api/designations").send({
      DesignationCode: "DES-002",
      DesignationName: "Assembly Operator",
      status: "Active"
    });
    const designationId = created.body.designation.id;
    const employee = await agent
      .post("/api/employees")
      .send(buildValidEmployee());

    const assigned = await agent
      .post(`/api/designations/${designationId}/employees`)
      .send({ employeeIds: [employee.body.employee.id] });
    expect(assigned.status).toBe(200);
    expect(assigned.body.employees).toHaveLength(1);
    expect(assigned.body.employees[0].designationName).toBe(
      "Assembly Operator"
    );

    const listed = await agent.get("/api/designations");
    expect(listed.status).toBe(200);
    expect(listed.body.designations[0].employeeCount).toBe(1);
    expect(
      (await agent.delete(`/api/designations/${designationId}`)).status
    ).toBe(409);

    const options = await agent.get("/api/employees/master-options");
    expect(options.status).toBe(200);
    expect(options.body.options.designations).toContainEqual({
      id: designationId,
      label: "DES-002 - Assembly Operator"
    });

    const unassigned = await agent.delete(
      `/api/designations/${designationId}/employees/${employee.body.employee.id}`
    );
    expect(unassigned.status).toBe(200);
    expect(unassigned.body.employees).toHaveLength(0);
    expect(
      (await agent.delete(`/api/designations/${designationId}`)).status
    ).toBe(200);
  });

  it("returns validation errors instead of server errors for invalid payloads", async () => {
    const invalid = await agent.post("/api/designations").send({});
    expect(invalid.status).toBe(400);

    const unauthenticated = await request(app).get("/api/designations");
    expect(unauthenticated.status).toBe(401);
  });

  it("supports backend pagination and stats on GET /api/designations", async () => {
    await agent.post("/api/designations").send({
      DesignationCode: "DES-001",
      DesignationName: "Alpha Role",
      status: "Active"
    });
    await agent.post("/api/designations").send({
      DesignationCode: "DES-002",
      DesignationName: "Beta Role",
      status: "Inactive"
    });

    const page2 = await agent.get("/api/designations?page=2&limit=1");
    expect(page2.status).toBe(200);
    expect(page2.body.designations.map((d) => d.DesignationCode)).toEqual([
      "DES-002"
    ]);
    expect(page2.body.pagination).toEqual({
      total: 2,
      page: 2,
      limit: 1,
      totalPages: 2
    });
    expect(page2.body.stats).toEqual({
      total: 2,
      active: 1,
      totalAssigned: 0
    });
  });
});
