const { getPool } = require("../src/config/db");
const { env } = require("../src/config/env");
const { app, closeTestDb, initTestDb, request } = require("./testHelper");

describe("Auth & Health Module (/api/auth, /api/health)", () => {
  beforeAll(async () => {
    await initTestDb();
  });

  afterAll(async () => {
    await closeTestDb();
  });

  it("connects to isolated test database and returns health status with request ID", async () => {
    expect(env.mysql.database).toMatch(/_test$/);
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBe("mysql");
    expect(res.headers["x-request-id"]).toBeTruthy();
  });

  it("rejects /api/auth/me with no token (401) and wrong token (401)", async () => {
    const noToken = await request(app).get("/api/auth/me");
    expect(noToken.status).toBe(401);
    expect(noToken.body.success).toBe(false);

    const badToken = await request(app)
      .get("/api/auth/me")
      .set("Cookie", "shayona_token=invalid.jwt.token");
    expect(badToken.status).toBe(401);
    expect(badToken.body.success).toBe(false);
  });

  it("rejects login with missing fields (400), non-string fields (400), and SQLi attempt (401)", async () => {
    const empty = await request(app).post("/api/auth/login").send({});
    expect(empty.status).toBe(400);

    const objInjection = await request(app)
      .post("/api/auth/login")
      .send({ email: { $ne: "" }, password: "x" });
    expect(objInjection.status).toBe(400);

    const sqli = await request(app)
      .post("/api/auth/login")
      .send({ email: "' OR 1=1 --", password: "' OR '1'='1" });
    expect(sqli.status).toBe(401);

    const wrongPass = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@shayonaglass.com", password: "WrongPassword123" });
    expect(wrongPass.status).toBe(401);
  });

  it("rejects login for inactive accounts (403)", async () => {
    const pool = getPool();
    await pool.query("UPDATE users SET is_active = 0 WHERE email = ?", [
      "employee@shayonaglass.com"
    ]);
    try {
      const res = await request(app).post("/api/auth/login").send({
        email: "employee@shayonaglass.com",
        password: "Employee@123"
      });
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    } finally {
      await pool.query("UPDATE users SET is_active = 1 WHERE email = ?", [
        "employee@shayonaglass.com"
      ]);
    }
  });

  it("logs in cleanly (200 + httpOnly cookie), reads /me (200), and revokes token on logout", async () => {
    const agent = request.agent(app);
    const loginRes = await agent.post("/api/auth/login").send({
      email: "admin@shayonaglass.com",
      password: "Admin@123"
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.user.email).toBe("admin@shayonaglass.com");
    const rawCookie = loginRes.headers["set-cookie"]?.[0] || "";
    expect(rawCookie).toContain("shayona_token=");
    expect(rawCookie).toContain("HttpOnly");

    const meRes = await agent.get("/api/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe("admin@shayonaglass.com");

    const logoutRes = await agent.post("/api/auth/logout");
    expect(logoutRes.status).toBe(200);

    const afterLogout = await agent.get("/api/auth/me");
    expect(afterLogout.status).toBe(401);

    // Replaying revoked cookie must still fail with 401
    const cookiePair = rawCookie.split(";")[0];
    const replayRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", cookiePair);
    expect(replayRes.status).toBe(401);
  });

  it("loads and updates the signed-in user's profile without allowing role escalation", async () => {
    const pool = getPool();
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({
      email: "employee@shayonaglass.com",
      password: "Employee@123"
    });

    const profileRes = await agent.get("/api/auth/profile");
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.user.email).toBe("employee@shayonaglass.com");
    expect(profileRes.body.user.role).toBe("employee");

    const updateRes = await agent.patch("/api/auth/profile").send({
      name: "Aarav K. Mehta",
      department: "Production",
      role: "admin"
    });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.user.name).toBe("Aarav K. Mehta");
    expect(updateRes.body.user.department).toBe("Production");
    expect(updateRes.body.user.role).toBe("employee");

    // Restore original seeded test user fields
    await pool.query(
      "UPDATE users SET name = ?, department = ? WHERE email = ?",
      ["Aarav Mehta", "Glass Production", "employee@shayonaglass.com"]
    );
  });

  it("validates current password and updates password via PUT /api/auth/password", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({
      email: "employee@shayonaglass.com",
      password: "Employee@123"
    });

    const wrongRes = await agent.put("/api/auth/password").send({
      currentPassword: "WrongPassword",
      newPassword: "NewPassword@123",
      confirmPassword: "NewPassword@123"
    });
    expect(wrongRes.status).toBe(400);

    try {
      const okRes = await agent.put("/api/auth/password").send({
        currentPassword: "Employee@123",
        newPassword: "NewPassword@123",
        confirmPassword: "NewPassword@123"
      });
      expect(okRes.status).toBe(200);
      expect(okRes.body.success).toBe(true);

      const newLogin = await request(app).post("/api/auth/login").send({
        email: "employee@shayonaglass.com",
        password: "NewPassword@123"
      });
      expect(newLogin.status).toBe(200);
    } finally {
      await agent.put("/api/auth/password").send({
        currentPassword: "NewPassword@123",
        newPassword: "Employee@123",
        confirmPassword: "Employee@123"
      });
    }
  });
});
