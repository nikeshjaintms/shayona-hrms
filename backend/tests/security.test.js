const { env, parseCorsOrigins } = require("../src/config/env");
const { resetRateLimiters } = require("../src/middlewares/rateLimitMiddleware");
const authService = require("../src/services/authService");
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

describe("Phase 1 Security Controls (Helmet, Rate Limit, CORS, Roles, Seeding)", () => {
  beforeAll(async () => {
    await initTestDb();
    await seedStandardTestRbac();
  });

  beforeEach(async () => {
    await clearDomainTables();
    resetRateLimiters();
  });

  afterAll(async () => {
    resetRateLimiters();
    await clearDomainTables();
    await clearRbacTables();
    await closeTestDb();
  });

  it("includes helmet security headers on API responses", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("SAMEORIGIN");
  });

  it("enforces strict rate limiting on POST /api/auth/login", async () => {
    const limit = env.rateLimit.loginMax;
    for (let i = 0; i < limit; i += 1) {
      const attempt = await request(app)
        .post("/api/auth/login")
        .send({ email: "admin@shayonaglass.com", password: "WrongPassword!" });
      expect(attempt.status).toBe(401);
    }

    const blocked = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@shayonaglass.com", password: "WrongPassword!" });
    expect(blocked.status).toBe(429);
    expect(blocked.body.success).toBe(false);
    expect(blocked.body.message).toMatch(/too many login attempts/i);
  });

  it("rejects unauthorized CORS origins and disallows wildcard origins", async () => {
    expect(() => parseCorsOrigins("*")).toThrow(/wildcard/i);

    const rejected = await request(app)
      .get("/api/health")
      .set("Origin", "https://evil-attacker.example.com");
    expect(rejected.status).toBe(403);
    expect(rejected.headers["access-control-allow-origin"]).toBeUndefined();

    const allowedOrigin = env.corsOrigins[0];
    const allowed = await request(app)
      .get("/api/health")
      .set("Origin", allowedOrigin);
    expect(allowed.status).toBe(200);
    expect(allowed.headers["access-control-allow-origin"]).toBe(allowedOrigin);
    expect(allowed.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("blocks employee role from write/delete routes while allowing read and admin/hr writes", async () => {
    const employeeAgent = await createAuthedAgent("employee");
    const hrAgent = await createAuthedAgent("hr");

    // Employee role can read lists
    const listEmp = await employeeAgent.get("/api/employees");
    expect(listEmp.status).toBe(200);
    const listCon = await employeeAgent.get("/api/contractors");
    expect(listCon.status).toBe(200);
    const listRos = await employeeAgent.get("/api/rosters");
    expect(listRos.status).toBe(200);

    // Employee role is forbidden (403) on write/delete routes
    const createConForbidden = await employeeAgent
      .post("/api/contractors")
      .send(buildValidContractor());
    expect(createConForbidden.status).toBe(403);

    const createEmpForbidden = await employeeAgent
      .post("/api/employees")
      .send(buildValidEmployee());
    expect(createEmpForbidden.status).toBe(403);

    const bulkDelForbidden = await employeeAgent
      .post("/api/employees/bulk-delete")
      .send({ ids: [1] });
    expect(bulkDelForbidden.status).toBe(403);

    const rosterWriteForbidden = await employeeAgent.post("/api/rosters").send({
      employeeId: 1,
      shiftKey: "morning",
      shiftType: "R",
      shift1: "Morning (06:00 - 14:00)",
      date: "2026-12-15"
    });
    expect(rosterWriteForbidden.status).toBe(403);

    // HR role IS allowed to create/update/delete across modules
    const conRes = await hrAgent
      .post("/api/contractors")
      .send(buildValidContractor());
    expect(conRes.status).toBe(201);
    const contractorId = conRes.body.contractor.id;

    const empRes = await hrAgent
      .post("/api/employees")
      .send(buildValidEmployee());
    expect(empRes.status).toBe(201);
    const employeeId = empRes.body.employee.id;

    // Employee role still blocked from update/delete/assign on existing records
    const assignForbidden = await employeeAgent
      .post(`/api/contractors/${contractorId}/employees`)
      .send({ employeeIds: [employeeId] });
    expect(assignForbidden.status).toBe(403);

    const updateEmpForbidden = await employeeAgent
      .put(`/api/employees/${employeeId}`)
      .send(buildValidEmployee({ name: "Tampered" }));
    expect(updateEmpForbidden.status).toBe(403);

    const deleteEmpForbidden = await employeeAgent.delete(
      `/api/employees/${employeeId}`
    );
    expect(deleteEmpForbidden.status).toBe(403);

    const deleteConForbidden = await employeeAgent.delete(
      `/api/contractors/${contractorId}`
    );
    expect(deleteConForbidden.status).toBe(403);

    // HR cleans up created roster/employee/contractor
    const rosterRes = await hrAgent.post("/api/rosters").send({
      employeeId,
      shiftKey: "morning",
      shiftType: "R",
      shift1: "Morning (06:00 - 14:00)",
      date: "2026-12-15"
    });
    expect(rosterRes.status).toBe(201);
    const rosterId = rosterRes.body.rosters[0].id;

    const delRosForbidden = await employeeAgent.delete(
      `/api/rosters/${rosterId}`
    );
    expect(delRosForbidden.status).toBe(403);

    expect((await hrAgent.delete(`/api/rosters/${rosterId}`)).status).toBe(200);
    expect((await hrAgent.delete(`/api/employees/${employeeId}`)).status).toBe(
      200
    );
    expect(
      (await hrAgent.delete(`/api/contractors/${contractorId}`)).status
    ).toBe(200);
  });

  it("never seeds default users when running in production mode", async () => {
    const prevIsProd = env.isProd;
    env.isProd = true;
    try {
      const seeded = await authService.seedDefaultUsers([
        {
          name: "Should Not Seed",
          email: "prod-seed@example.com",
          password: "SecretPassword123",
          role: "admin"
        }
      ]);
      expect(seeded).toBe(0);
    } finally {
      env.isProd = prevIsProd;
    }
  });

  it("redacts sensitive employee PII for employee role while preserving it for HR/admin", async () => {
    const hrAgent = await createAuthedAgent("hr");
    const employeeAgent = await createAuthedAgent("employee");

    const created = await hrAgent
      .post("/api/employees")
      .send(buildValidEmployee());
    expect(created.status).toBe(201);
    const empId = created.body.employee.id;

    const hrDetail = await hrAgent.get(`/api/employees/${empId}`);
    expect(hrDetail.status).toBe(200);
    expect(hrDetail.body.employee.aadhaarNo).toBe("123456789012");
    expect(hrDetail.body.employee.panNo).toBe("ABCDE1234F");

    const empList = await employeeAgent.get("/api/employees");
    expect(empList.status).toBe(200);
    expect(empList.body.employees[0].name).toBe("Kiranbhai Patel");
    expect(empList.body.employees[0].aadhaarNo).toBe("");
    expect(empList.body.employees[0].panNo).toBe("");
    expect(empList.body.employees[0].mobile).toBe("");
    expect(empList.body.employees[0].email).toBe("");
    expect(empList.body.employees[0].permanentAddress).toBe("");

    const empDetail = await employeeAgent.get(`/api/employees/${empId}`);
    expect(empDetail.status).toBe(200);
    expect(empDetail.body.employee.aadhaarNo).toBe("");
    expect(empDetail.body.employee.panNo).toBe("");
  });

  it("invalidates previously issued JWT sessions when a user changes password", async () => {
    const sessionA = await createAuthedAgent("employee");
    const sessionB = await createAuthedAgent("employee");

    expect((await sessionA.get("/api/auth/me")).status).toBe(200);
    expect((await sessionB.get("/api/auth/me")).status).toBe(200);

    const changed = await sessionA.put("/api/auth/password").send({
      currentPassword: "Employee@123",
      newPassword: "NewEmployee@456",
      confirmPassword: "NewEmployee@456"
    });
    expect(changed.status).toBe(200);

    // Session A got a fresh cookie and stays valid
    expect((await sessionA.get("/api/auth/me")).status).toBe(200);

    // Session B holds the old token_version JWT -> rejected with 401
    expect((await sessionB.get("/api/auth/me")).status).toBe(401);

    // Restore original password for subsequent tests
    const restored = await sessionA.put("/api/auth/password").send({
      currentPassword: "NewEmployee@456",
      newPassword: "Employee@123",
      confirmPassword: "Employee@123"
    });
    expect(restored.status).toBe(200);
  });
});
