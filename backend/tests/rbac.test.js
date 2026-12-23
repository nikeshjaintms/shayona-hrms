const { subject } = require("@casl/ability");
const { getPool } = require("../src/config/db");
const { defineAbilityFor } = require("../src/ability/defineAbility");
const { authorize } = require("../src/middlewares/abilityMiddleware");
const {
  closeTestDb,
  createAuthedAgent,
  initTestDb,
  request,
  app
} = require("./testHelper");

async function clearRbacTables() {
  const pool = getPool();
  await pool.query("DELETE FROM user_roles");
  await pool.query("DELETE FROM role_permissions");
  await pool.query("DELETE FROM permissions");
  await pool.query("DELETE FROM roles");
}

describe("CASL Roles & Permissions Module (/api/rbac, /api/auth/permissions)", () => {
  beforeAll(async () => {
    await initTestDb();
    await clearRbacTables();
  });

  afterEach(async () => {
    await clearRbacTables();
  });

  afterAll(async () => {
    await clearRbacTables();
    await closeTestDb();
  });

  it("starts with empty roles/permissions tables (no auto-seeding)", async () => {
    const adminAgent = await createAuthedAgent("admin");
    const rolesRes = await adminAgent.get("/api/rbac/roles");
    expect(rolesRes.status).toBe(200);
    expect(rolesRes.body.roles).toEqual([]);

    const permsRes = await adminAgent.get("/api/rbac/permissions");
    expect(permsRes.status).toBe(200);
    expect(permsRes.body.permissions).toEqual([]);

    const meRes = await adminAgent.get("/api/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.roles).toEqual([]);
    expect(meRes.body.rules).toEqual([]);
  });

  it("builds CASL abilities with allow, inverted deny, fields, and interpolated conditions", () => {
    const user = { id: "5", department: "HR", email: "hr@shayonaglass.com" };
    const ability = defineAbilityFor(user, [
      {
        action: "read",
        subject: "Employee",
        fields: ["name", "email"],
        conditions: { department: "{{user.department}}" },
        inverted: false
      },
      {
        action: "delete",
        subject: "Employee",
        inverted: true
      }
    ]);

    expect(
      ability.can("read", subject("Employee", { department: "HR" }), "name")
    ).toBe(true);
    expect(
      ability.can("read", subject("Employee", { department: "HR" }), "panNo")
    ).toBe(false);
    expect(
      ability.can("read", subject("Employee", { department: "IT" }), "name")
    ).toBe(false);
    expect(ability.can("delete", "Employee")).toBe(false);
  });

  it("applies deny (inverted) rules even if they appear before allow rules", () => {
    const ability = defineAbilityFor({ id: "1" }, [
      { action: "delete", subject: "Salary", inverted: true },
      { action: "manage", subject: "Salary", inverted: false }
    ]);

    expect(ability.can("read", "Salary")).toBe(true);
    expect(ability.can("delete", "Salary")).toBe(false);
  });

  it("enforces authorize() middleware using CASL rules", async () => {
    const middleware = authorize("read", "Salary");

    const deniedReq = {
      user: { id: "999" },
      ability: defineAbilityFor({ id: "999" }, [])
    };
    let deniedErr;
    await middleware(deniedReq, {}, (err) => {
      deniedErr = err;
    });
    expect(deniedErr).toBeDefined();
    expect(deniedErr.status).toBe(403);

    const allowedReq = {
      user: { id: "999" },
      ability: defineAbilityFor({ id: "999" }, [
        { action: "read", subject: "Salary", inverted: false }
      ])
    };
    let allowedErr;
    await middleware(allowedReq, {}, (err) => {
      allowedErr = err;
    });
    expect(allowedErr).toBeUndefined();
  });

  it("blocks unauthenticated (401) and non-admin (403) users from /api/rbac routes", async () => {
    const noAuth = await request(app).get("/api/rbac/roles");
    expect(noAuth.status).toBe(401);

    const hrAgent = await createAuthedAgent("hr");
    const hrRes = await hrAgent.get("/api/rbac/roles");
    expect(hrRes.status).toBe(403);

    const empAgent = await createAuthedAgent("employee");
    const empRes = await empAgent.post("/api/rbac/roles").send({ name: "x" });
    expect(empRes.status).toBe(403);
  });

  it("supports manual role/permission creation, assignment, and live /api/auth/permissions hydration", async () => {
    const adminAgent = await createAuthedAgent("admin");
    const empAgent = await createAuthedAgent("employee");

    const empMeBefore = await empAgent.get("/api/auth/me");
    expect(empMeBefore.status).toBe(200);
    const employeeUserId = Number(empMeBefore.body.user.id);
    expect(empMeBefore.body.roles).toEqual([]);
    expect(empMeBefore.body.rules).toEqual([]);

    // Constants endpoint
    const constRes = await adminAgent.get("/api/rbac/constants");
    expect(constRes.status).toBe(200);
    expect(constRes.body.actionList).toContain("read");
    expect(constRes.body.subjectList).toContain("Employee");

    // Users list endpoint (no passwordHash leaked)
    const usersRes = await adminAgent.get("/api/rbac/users");
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.users.length).toBeGreaterThanOrEqual(3);
    expect(usersRes.body.users[0].passwordHash).toBeUndefined();

    // Create role
    const roleRes = await adminAgent.post("/api/rbac/roles").send({
      name: "payroll_viewer",
      displayName: "Payroll Viewer",
      description: "Can read salary records only"
    });
    expect(roleRes.status).toBe(201);
    const roleId = roleRes.body.role.id;

    // Duplicate role rejected
    const dupRes = await adminAgent.post("/api/rbac/roles").send({
      name: "payroll_viewer"
    });
    expect(dupRes.status).toBe(409);

    // Create permission with fields & inverted deny
    const readPermRes = await adminAgent.post("/api/rbac/permissions").send({
      action: "read",
      subject: "Salary",
      fields: ["basic", "netPay"],
      conditions: { department: "{{user.department}}" }
    });
    expect(readPermRes.status).toBe(201);
    const readPermId = readPermRes.body.permission.id;

    const denyPermRes = await adminAgent.post("/api/rbac/permissions").send({
      action: "delete",
      subject: "Salary",
      inverted: true
    });
    expect(denyPermRes.status).toBe(201);
    const denyPermId = denyPermRes.body.permission.id;

    // Assign permissions to role
    const assignPermsRes = await adminAgent
      .post(`/api/rbac/roles/${roleId}/permissions`)
      .send({ permissionIds: [readPermId, denyPermId] });
    expect(assignPermsRes.status).toBe(200);
    expect(assignPermsRes.body.permissions).toHaveLength(2);

    // Assign role to employee user
    const assignUserRes = await adminAgent
      .post(`/api/rbac/roles/${roleId}/users`)
      .send({ userIds: [employeeUserId] });
    expect(assignUserRes.status).toBe(200);
    expect(assignUserRes.body.users).toHaveLength(1);

    // Employee now sees live CASL roles & rules on /api/auth/me and /api/auth/permissions
    const empPermsRes = await empAgent.get("/api/auth/permissions");
    expect(empPermsRes.status).toBe(200);
    expect(empPermsRes.body.roles).toEqual(["payroll_viewer"]);
    expect(empPermsRes.body.rules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: "read",
          subject: "Salary",
          fields: ["basic", "netPay"],
          conditions: { department: "Glass Production" }
        }),
        expect.objectContaining({
          action: "delete",
          subject: "Salary",
          inverted: true
        })
      ])
    );

    // Deactivating role revokes effective rules immediately
    const deactivateRes = await adminAgent
      .put(`/api/rbac/roles/${roleId}`)
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);

    const empPermsAfterDeactivate = await empAgent.get("/api/auth/permissions");
    expect(empPermsAfterDeactivate.status).toBe(200);
    expect(empPermsAfterDeactivate.body.roles).toEqual([]);
    expect(empPermsAfterDeactivate.body.rules).toEqual([]);

    // Sync permissions atomically via PUT (replace with single permission, then clear all)
    const syncOneRes = await adminAgent
      .put(`/api/rbac/roles/${roleId}/permissions`)
      .send({ permissionIds: [readPermId] });
    expect(syncOneRes.status).toBe(200);
    expect(syncOneRes.body.permissions).toHaveLength(1);

    const syncEmptyRes = await adminAgent
      .put(`/api/rbac/roles/${roleId}/permissions`)
      .send({ permissionIds: [] });
    expect(syncEmptyRes.status).toBe(200);
    expect(syncEmptyRes.body.permissions).toEqual([]);

    // Re-assign both for remaining assertions
    await adminAgent
      .post(`/api/rbac/roles/${roleId}/permissions`)
      .send({ permissionIds: [readPermId, denyPermId] });

    // Remove user and permission cleanly
    const removeUserRes = await adminAgent.delete(
      `/api/rbac/roles/${roleId}/users/${employeeUserId}`
    );
    expect(removeUserRes.status).toBe(200);
    expect(removeUserRes.body.users).toHaveLength(0);

    const removePermRes = await adminAgent.delete(
      `/api/rbac/roles/${roleId}/permissions/${readPermId}`
    );
    expect(removePermRes.status).toBe(200);
    expect(removePermRes.body.permissions).toHaveLength(1);

    // Delete role & permissions
    expect((await adminAgent.delete(`/api/rbac/roles/${roleId}`)).status).toBe(
      200
    );
    expect(
      (await adminAgent.delete(`/api/rbac/permissions/${readPermId}`)).status
    ).toBe(200);
    expect(
      (await adminAgent.delete(`/api/rbac/permissions/${denyPermId}`)).status
    ).toBe(200);
  });
});
