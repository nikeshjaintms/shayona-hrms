const {
  app,
  buildValidEmployee,
  clearDomainTables,
  closeTestDb,
  createAuthedAgent,
  initTestDb,
  request
} = require("./testHelper");

describe("Departments Module (/api/departments)", () => {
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

  it("creates, updates, searches, and deletes departments", async () => {
    const empty = await agent.get("/api/departments");
    expect(empty.status).toBe(200);
    expect(empty.body.departments).toEqual([]);

    const created = await agent.post("/api/departments").send({
      DepartmentCode: "DEP-001",
      DepartmentName: "Glass Production",
      status: "Active"
    });
    expect(created.status).toBe(201);
    const id = created.body.department.id;

    const updated = await agent.put(`/api/departments/${id}`).send({
      DepartmentCode: "DEP-001",
      DepartmentName: "Glass Manufacturing",
      status: "Active"
    });
    expect(updated.status).toBe(200);
    expect(updated.body.department.DepartmentName).toBe("Glass Manufacturing");

    const searched = await agent.get("/api/departments?search=Manufacturing");
    expect(searched.status).toBe(200);
    expect(searched.body.departments).toHaveLength(1);

    await agent.post("/api/employees").send(buildValidEmployee());
    const unrelatedEmployee = await agent.get("/api/departments");
    expect(unrelatedEmployee.body.departments[0].employeeCount).toBe(0);
    expect(unrelatedEmployee.body.stats.totalAssigned).toBe(0);

    const deleted = await agent.delete(`/api/departments/${id}`);
    expect(deleted.status).toBe(200);
    expect((await agent.get("/api/departments")).body.departments).toEqual([]);
  });

  it("does not allow deleting a department with assigned employees", async () => {
    const department = await agent.post("/api/departments").send({
      DepartmentCode: "DEP-002",
      DepartmentName: "Assembly",
      status: "Active"
    });
    const employee = await agent
      .post("/api/employees")
      .send(buildValidEmployee());
    const assigned = await agent
      .post(`/api/departments/${department.body.department.id}/employees`)
      .send({ employeeIds: [employee.body.employee.id] });

    expect(assigned.status).toBe(200);
    expect(assigned.body.employees[0].categoryId).toBe("02 - PERMANENT");
    expect(assigned.body.employees[0].departmentName).toBe("Assembly");
    expect(
      (await agent.delete(`/api/departments/${department.body.department.id}`))
        .status
    ).toBe(409);
  });

  it("provides backend departments as employee form options and saves their IDs", async () => {
    const department = await agent.post("/api/departments").send({
      DepartmentCode: "DEP-003",
      DepartmentName: "Quality Control",
      status: "Active"
    });
    expect(department.status).toBe(201);

    const options = await agent.get("/api/employees/master-options");
    expect(options.status).toBe(200);
    expect(options.body.options.departments).toContainEqual({
      id: department.body.department.id,
      label: "DEP-003 - Quality Control"
    });

    const employee = await agent.post("/api/employees").send(
      buildValidEmployee({
        departmentId: department.body.department.id,
        departmentName: "stale name"
      })
    );
    expect(employee.status).toBe(201);
    expect(employee.body.employee.departmentId).toBe(
      department.body.department.id
    );
    expect(employee.body.employee.departmentName).toBe("Quality Control");
  });

  it("validates department data and requires authentication", async () => {
    expect((await agent.post("/api/departments").send({})).status).toBe(400);
    expect((await request(app).get("/api/departments")).status).toBe(401);
  });

  it("supports backend pagination and stats on GET /api/departments", async () => {
    await agent.post("/api/departments").send({
      DepartmentCode: "DEP-001",
      DepartmentName: "Alpha Dept",
      status: "Active"
    });
    await agent.post("/api/departments").send({
      DepartmentCode: "DEP-002",
      DepartmentName: "Beta Dept",
      status: "Inactive"
    });

    const page2 = await agent.get("/api/departments?page=2&limit=1");
    expect(page2.status).toBe(200);
    expect(page2.body.departments.map((d) => d.DepartmentCode)).toEqual([
      "DEP-002"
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
