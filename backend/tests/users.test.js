const { getPool } = require("../src/config/db");
const {
  app,
  clearRbacTables,
  closeTestDb,
  createAuthedAgent,
  grantUserPermissions,
  initTestDb,
  request
} = require("./testHelper");

const CREATED_EMAIL = "newuser.test@shayonaglass.com";

async function cleanupTestUser() {
  await getPool().query("DELETE FROM users WHERE email IN (?, ?)", [
    CREATED_EMAIL,
    "updated.test@shayonaglass.com"
  ]);
}

describe("Users Module (/api/users)", () => {
  let adminAgent;
  let managedRoleId;

  beforeAll(async () => {
    await initTestDb();
    await clearRbacTables();
    await cleanupTestUser();
    managedRoleId = await grantUserPermissions(
      "admin",
      [{ action: "manage", subject: "User" }],
      "user_manager_test"
    );
    adminAgent = await createAuthedAgent("admin");
  });

  afterEach(async () => {
    await cleanupTestUser();
  });

  afterAll(async () => {
    await cleanupTestUser();
    await clearRbacTables();
    await closeTestDb();
  });

  it("enforces authentication and CASL permissions strictly", async () => {
    expect((await request(app).get("/api/users")).status).toBe(401);

    const empAgent = await createAuthedAgent("employee");
    expect((await empAgent.get("/api/users")).status).toBe(403);
    expect((await empAgent.get("/api/users/roles")).status).toBe(403);
    expect((await empAgent.post("/api/users").send({})).status).toBe(403);

    // Grant HR only read User -> GET succeeds, writes return 403
    await grantUserPermissions(
      "hr",
      [{ action: "read", subject: "User" }],
      "user_reader_test"
    );
    const hrAgent = await createAuthedAgent("hr");
    const listRes = await hrAgent.get("/api/users");
    expect(listRes.status).toBe(200);
    expect(listRes.body.users.length).toBeGreaterThanOrEqual(3);
    expect(listRes.body.users[0].passwordHash).toBeUndefined();
    expect((await hrAgent.get("/api/users/roles")).status).toBe(200);
    expect((await hrAgent.post("/api/users").send({})).status).toBe(403);
  });

  it("supports full user CRUD, duplicate email check, role assignment, password reset revocation, and self-protection", async () => {
    // List assignable roles
    const roleOpts = await adminAgent.get("/api/users/roles");
    expect(roleOpts.status).toBe(200);
    expect(
      roleOpts.body.roles.some((r) => String(r.id) === String(managedRoleId))
    ).toBe(true);

    // Create user with a custom Account Type (matches dynamic role name)
    const createRes = await adminAgent.post("/api/users").send({
      name: "Test Created User",
      email: CREATED_EMAIL,
      password: "Password@123",
      role: "user_manager_test",
      department: "Quality",
      employeeId: "SHY-999",
      isActive: true
    });
    expect(createRes.status).toBe(201);
    const createdId = createRes.body.user.id;
    expect(createRes.body.user.role).toBe("user_manager_test");
    expect(createRes.body.user.passwordHash).toBeUndefined();
    expect(createRes.body.user.assignedRoles).toHaveLength(1);

    // Duplicate email -> 409
    const dupRes = await adminAgent.post("/api/users").send({
      name: "Duplicate",
      email: CREATED_EMAIL,
      password: "Password@123"
    });
    expect(dupRes.status).toBe(409);

    // Search & filter
    const searchRes = await adminAgent.get(
      "/api/users?search=newuser.test&status=active&role=user_manager_test"
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.users).toHaveLength(1);
    expect(searchRes.body.stats.total).toBeGreaterThanOrEqual(4);

    // Created user can log in
    const userAgent = request.agent(app);
    const loginRes = await userAgent.post("/api/auth/login").send({
      email: CREATED_EMAIL,
      password: "Password@123"
    });
    expect(loginRes.status).toBe(200);
    expect((await userAgent.get("/api/auth/me")).status).toBe(200);

    // Update user & clear roles
    const updateRes = await adminAgent.put(`/api/users/${createdId}`).send({
      name: "Updated User Name",
      email: "updated.test@shayonaglass.com",
      department: "Production"
    });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.user.name).toBe("Updated User Name");

    const assignClearRes = await adminAgent
      .put(`/api/users/${createdId}/roles`)
      .send({ roleIds: [] });
    expect(assignClearRes.status).toBe(200);
    expect(assignClearRes.body.user.assignedRoles).toEqual([]);

    // Password reset revokes existing session immediately
    const resetRes = await adminAgent
      .put(`/api/users/${createdId}/password`)
      .send({ newPassword: "NewPassword@456" });
    expect(resetRes.status).toBe(200);
    expect((await userAgent.get("/api/auth/me")).status).toBe(401);

    // Can log in with new password
    expect(
      (
        await request(app).post("/api/auth/login").send({
          email: "updated.test@shayonaglass.com",
          password: "NewPassword@456"
        })
      ).status
    ).toBe(200);

    // Self-delete & self-deactivate blocked
    const meRes = await adminAgent.get("/api/auth/me");
    const adminId = meRes.body.user.id;
    expect((await adminAgent.delete(`/api/users/${adminId}`)).status).toBe(400);
    expect(
      (await adminAgent.put(`/api/users/${adminId}`).send({ isActive: false }))
        .status
    ).toBe(400);

    // Delete created user cleanly
    expect((await adminAgent.delete(`/api/users/${createdId}`)).status).toBe(
      200
    );
    expect((await adminAgent.get(`/api/users/${createdId}`)).status).toBe(404);
  });
});
