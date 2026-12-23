const {
  app,
  buildValidEmployee,
  clearDomainTables,
  clearRbacTables,
  closeTestDb,
  createAuthedAgent,
  grantUserPermissions,
  initTestDb,
  request
} = require("./testHelper");

describe("Departments Module (/api/departments)", () => {
  let agent;

  beforeAll(async () => {
    await initTestDb();
    await clearRbacTables();
    await grantUserPermissions(
      "admin",
      [
        { action: "manage", subject: "Department" },
        { action: "manage", subject: "Employee" }
      ],
      "dept_manager_test"
    );
    agent = await createAuthedAgent();
  });

  beforeEach(async () => {
    await clearDomainTables();
  });

  afterAll(async () => {
    await clearRbacTables();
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

  it("enforces granular CASL permissions on Department Master endpoints", async () => {
    const empAgent = await createAuthedAgent("employee");
    const hrAgent = await createAuthedAgent("hr");

    // Create a department and employee using admin (who has manage Department)
    const deptRes = await agent.post("/api/departments").send({
      DepartmentCode: "DEP-900",
      DepartmentName: "CASL Test Dept",
      status: "Active"
    });
    expect(deptRes.status).toBe(201);
    const deptId = deptRes.body.department.id;

    const empRes = await agent
      .post("/api/employees")
      .send(buildValidEmployee());
    expect(empRes.status).toBe(201);
    const empId = empRes.body.employee.id;

    // Employee has NO CASL permissions -> 403 even for GET
    expect((await empAgent.get("/api/departments")).status).toBe(403);
    expect((await empAgent.get(`/api/departments/${deptId}`)).status).toBe(403);
    expect((await empAgent.post("/api/departments").send({})).status).toBe(403);

    // Grant HR only read Department -> GET succeeds, writes/assign return 403
    await grantUserPermissions(
      "hr",
      [{ action: "read", subject: "Department" }],
      "dept_reader_test"
    );
    expect((await hrAgent.get("/api/departments")).status).toBe(200);
    expect((await hrAgent.get(`/api/departments/${deptId}`)).status).toBe(200);
    expect(
      (await hrAgent.get(`/api/departments/${deptId}/employees`)).status
    ).toBe(200);
    expect(
      (
        await hrAgent.post("/api/departments").send({
          DepartmentCode: "DEP-901",
          DepartmentName: "Blocked",
          status: "Active"
        })
      ).status
    ).toBe(403);
    expect(
      (
        await hrAgent.put(`/api/departments/${deptId}`).send({
          DepartmentCode: "DEP-900",
          DepartmentName: "Blocked",
          status: "Active"
        })
      ).status
    ).toBe(403);
    expect((await hrAgent.delete(`/api/departments/${deptId}`)).status).toBe(
      403
    );
    expect(
      (
        await hrAgent
          .post(`/api/departments/${deptId}/employees`)
          .send({ employeeIds: [empId] })
      ).status
    ).toBe(403);

    // Grant Employee assign Department -> can assign/remove employees, still cannot delete department
    await grantUserPermissions(
      "employee",
      [
        { action: "read", subject: "Department" },
        { action: "assign", subject: "Department" }
      ],
      "dept_assigner_test"
    );
    expect(
      (
        await empAgent
          .post(`/api/departments/${deptId}/employees`)
          .send({ employeeIds: [empId] })
      ).status
    ).toBe(200);
    expect(
      (await empAgent.delete(`/api/departments/${deptId}/employees/${empId}`))
        .status
    ).toBe(200);
    expect((await empAgent.delete(`/api/departments/${deptId}`)).status).toBe(
      403
    );
  });
});
