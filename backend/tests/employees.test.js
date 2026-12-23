const ExcelJS = require("exceljs");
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

describe("Employees Module (/api/employees)", () => {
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
    expect((await request(app).get("/api/employees")).status).toBe(401);
    expect(
      (
        await request(app)
          .get("/api/employees")
          .set("Cookie", "shayona_token=invalid.jwt")
      ).status
    ).toBe(401);
  });

  it("lists empty array (200), supports search & pagination, and rejects invalid pagination", async () => {
    const empty = await agent.get("/api/employees");
    expect(empty.status).toBe(200);
    expect(empty.body.employees).toEqual([]);

    await agent
      .post("/api/employees")
      .send(buildValidEmployee({ employeeCode: "E001", name: "Aarav Mehta" }));
    await agent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E002",
        name: "Priya Sharma",
        userId: "00000102"
      })
    );
    await agent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "E003",
        name: "Kiran Patel",
        userId: "00000103"
      })
    );

    const paged = await agent.get("/api/employees?limit=2&offset=1");
    expect(paged.status).toBe(200);
    expect(paged.body.employees.map((e) => e.employeeCode)).toEqual([
      "E002",
      "E003"
    ]);
    expect(paged.body.pagination.total).toBe(3);
    expect(paged.body.stats.total).toBe(3);

    const byPage = await agent.get("/api/employees?page=2&limit=2");
    expect(byPage.status).toBe(200);
    expect(byPage.body.employees.map((e) => e.employeeCode)).toEqual(["E003"]);
    expect(byPage.body.pagination).toEqual({
      total: 3,
      page: 2,
      limit: 2,
      totalPages: 2
    });

    const activeOnly = await agent.get("/api/employees?status=Inactive");
    expect(activeOnly.status).toBe(200);
    expect(activeOnly.body.employees).toEqual([]);

    const searched = await agent.get("/api/employees?search=Priya");
    expect(searched.status).toBe(200);
    expect(searched.body.employees).toHaveLength(1);
    expect(searched.body.employees[0].employeeCode).toBe("E002");

    const byDept = await agent.get("/api/employees?department=STAFF");
    expect(byDept.status).toBe(200);
    expect(byDept.body.employees).toHaveLength(3);

    const byEmpId = await agent.get(
      `/api/employees?employeeId=${searched.body.employees[0].id}`
    );
    expect(byEmpId.status).toBe(200);
    expect(byEmpId.body.employees.map((e) => e.employeeCode)).toEqual(["E002"]);

    const optionsRes = await agent.get("/api/employees/master-options");
    expect(optionsRes.status).toBe(200);
    expect(optionsRes.body.options.companies.length).toBeGreaterThan(0);
    expect(optionsRes.body.options.statesAndCities.Gujarat).toContain("Surat");
    expect(optionsRes.body.options.departments).toEqual([]);
    expect(optionsRes.body.options.designations).toEqual([]);

    expect((await agent.get("/api/employees?offset=-1")).status).toBe(400);
  });

  it("gets employee by id (200), returns 404 when missing, and rejects invalid/SQLi ids (400)", async () => {
    const created = await agent
      .post("/api/employees")
      .send(buildValidEmployee());
    const id = created.body.employee.id;

    const found = await agent.get(`/api/employees/${id}`);
    expect(found.status).toBe(200);
    expect(found.body.employee.id).toBe(id);

    expect((await agent.get("/api/employees/999999")).status).toBe(404);
    expect((await agent.get("/api/employees/not-an-id")).status).toBe(400);
    expect(
      (await agent.get(`/api/employees/${encodeURIComponent("' OR 1=1 --")}`))
        .status
    ).toBe(400);
  });

  it("creates permanent & contractor-linked employees (201), rejects invalid/oversized/SQLi/duplicate payloads", async () => {
    expect((await agent.post("/api/employees").send({})).status).toBe(400);

    // Contractor category without valid contractor must return 400
    const missingCon = await agent.post("/api/employees").send(
      buildValidEmployee({
        categoryId: "03 - CONTRACTOR",
        contractorId: "999999"
      })
    );
    expect(missingCon.status).toBe(400);

    // Oversized strings must return 400 cleanly (never 500)
    const oversized = await agent.post("/api/employees").send(
      buildValidEmployee({
        email: `${"a".repeat(160)}@example.com`
      })
    );
    expect(oversized.status).toBe(400);

    const sqliInput = await agent.post("/api/employees").send(
      buildValidEmployee({
        employeeCode: "' OR 1=1 --"
      })
    );
    expect(sqliInput.status).toBe(400);

    // Format & cross-field Zod rules
    expect(
      (
        await agent
          .post("/api/employees")
          .send(buildValidEmployee({ panNo: "BADPAN" }))
      ).status
    ).toBe(400);
    expect(
      (
        await agent
          .post("/api/employees")
          .send(buildValidEmployee({ aadhaarNo: "12345" }))
      ).status
    ).toBe(400);
    expect(
      (
        await agent
          .post("/api/employees")
          .send(buildValidEmployee({ mobile: "1234567890" }))
      ).status
    ).toBe(400);
    expect(
      (
        await agent
          .post("/api/employees")
          .send(buildValidEmployee({ status: "Resigned", resignDate: "" }))
      ).status
    ).toBe(400);

    const cRes = await agent
      .post("/api/contractors")
      .send(buildValidContractor());
    const contractorId = cRes.body.contractor.id;

    const created = await agent.post("/api/employees").send(
      buildValidEmployee({
        name: "Dr. R. K. O'Connor-Patel",
        categoryId: "03 - CONTRACTOR",
        contractorId
      })
    );
    expect(created.status).toBe(201);
    expect(created.body.employee.contractorName).toBe(
      cRes.body.contractor.contractorName
    );
    expect(created.body.employee.userId).toBe(
      created.body.employee.employeeCode
    );

    // Contractor category omits optional personal/address fields, while requiring core identity, contractor, job, and shift fields
    const minimalContractorRes = await agent.post("/api/employees").send({
      employeeCode: "CON01",
      name: "Maheshbhai Gohil",
      fatherName: "Dineshbhai Gohil",
      mobile: "9876543211",
      categoryId: "03 - CONTRACTOR",
      contractorId,
      departmentId: "01 - STAFF",
      designationId: "01 - STAFF",
      swipeCardNo: "11620995",
      joiningDate: "2026-12-16"
    });
    expect(minimalContractorRes.status).toBe(201);
    expect(minimalContractorRes.body.employee.userId).toBe("CON01");

    const missingDepartment = await agent.post("/api/employees").send({
      employeeCode: "CON05",
      name: "Maheshbhai Gohil",
      fatherName: "Dineshbhai Gohil",
      mobile: "9876543211",
      categoryId: "03 - CONTRACTOR",
      contractorId,
      designationId: "01 - STAFF",
      swipeCardNo: "11620997",
      joiningDate: "2026-12-16"
    });
    expect(missingDepartment.status).toBe(400);

    const missingDesignation = await agent.post("/api/employees").send({
      employeeCode: "CON04",
      name: "Maheshbhai Gohil",
      fatherName: "Dineshbhai Gohil",
      mobile: "9876543211",
      categoryId: "03 - CONTRACTOR",
      contractorId,
      departmentId: "01 - STAFF",
      swipeCardNo: "11620996",
      joiningDate: "2026-12-16"
    });
    expect(missingDesignation.status).toBe(400);

    const contractorMissingSwipe = await agent.post("/api/employees").send({
      employeeCode: "CON03",
      name: "Maheshbhai Gohil",
      fatherName: "Dineshbhai Gohil",
      mobile: "9876543211",
      categoryId: "03 - CONTRACTOR",
      contractorId,
      joiningDate: "2026-12-16"
    });
    expect(contractorMissingSwipe.status).toBe(400);

    const contractorMissingFather = await agent.post("/api/employees").send({
      employeeCode: "CON02",
      name: "Maheshbhai Gohil",
      fatherName: "",
      mobile: "9876543211",
      categoryId: "03 - CONTRACTOR",
      contractorId
    });
    expect(contractorMissingFather.status).toBe(400);

    const dup = await agent
      .post("/api/employees")
      .send(buildValidEmployee({ employeeCode: "e001" }));
    expect(dup.status).toBe(409);
  });

  it("updates employee (200) and handles 404, 400, 409", async () => {
    const e1 = await agent
      .post("/api/employees")
      .send(buildValidEmployee({ employeeCode: "E001" }));
    await agent
      .post("/api/employees")
      .send(buildValidEmployee({ employeeCode: "E002", userId: "00000102" }));

    const id = e1.body.employee.id;
    const upd = await agent.put(`/api/employees/${id}`).send(
      buildValidEmployee({
        employeeCode: "E001",
        experienceHistory: "7 Years"
      })
    );
    expect(upd.status).toBe(200);
    expect(upd.body.employee.experienceHistory).toBe("7 Years");

    expect(
      (await agent.put("/api/employees/999999").send(buildValidEmployee()))
        .status
    ).toBe(404);
    expect(
      (await agent.put(`/api/employees/${id}`).send({ employeeCode: "X" }))
        .status
    ).toBe(400);
    expect(
      (
        await agent
          .put(`/api/employees/${id}`)
          .send(buildValidEmployee({ employeeCode: "E002" }))
      ).status
    ).toBe(409);
  });

  it("deletes single and bulk employees, and supports transactional CSV import", async () => {
    const e1 = await agent
      .post("/api/employees")
      .send(buildValidEmployee({ employeeCode: "E001" }));
    const e2 = await agent
      .post("/api/employees")
      .send(buildValidEmployee({ employeeCode: "E002", userId: "00000102" }));

    expect(
      (await agent.post("/api/employees/bulk-delete").send({ ids: [] })).status
    ).toBe(400);
    expect(
      (await agent.post("/api/employees/bulk-delete").send({ ids: ["abc"] }))
        .status
    ).toBe(400);

    const del1 = await agent.delete(`/api/employees/${e1.body.employee.id}`);
    expect(del1.status).toBe(200);
    expect(
      (await agent.delete(`/api/employees/${e1.body.employee.id}`)).status
    ).toBe(404);

    // Import CSV: skips duplicate E002 & in-batch duplicates, normalizes Excel format, creates E003, returns errorRows for invalid rows
    const importRes = await agent.post("/api/employees/import").send({
      employees: [
        buildValidEmployee({
          employeeCode: "E002",
          userId: "00000102",
          experienceHistory: "Should not overwrite existing employee"
        }),
        buildValidEmployee({
          employeeCode: "3",
          userId: "3",
          dateOfBirth: "30-09-01",
          joiningDate: "01-01-11",
          aadhaarNo: "4.03312E+11",
          name: "New CSV Employee"
        }),
        buildValidEmployee({
          employeeCode: "0003",
          userId: "3",
          name: "Duplicate Within Batch"
        }),
        { employeeCode: "X", name: "123Invalid" }
      ]
    });
    expect(importRes.status).toBe(200);
    expect(importRes.body.skipped).toBe(2);
    expect(importRes.body.created).toBe(1);
    expect(importRes.body.updated).toBe(0);
    expect(importRes.body.errors).toHaveLength(1);
    expect(importRes.body.errorRows).toHaveLength(1);
    expect(importRes.body.errorRows[0].error).toBeTruthy();

    // Existing E002 must remain unchanged (skipped)
    const e2After = await agent.get(`/api/employees/${e2.body.employee.id}`);
    expect(e2After.body.employee.experienceHistory).toBe("5 Years");

    const allAfter = await agent.get("/api/employees");
    const bulkIds = allAfter.body.employees.map((e) => e.id);
    expect(bulkIds).toContain(e2.body.employee.id);

    const bulkRes = await agent
      .post("/api/employees/bulk-delete")
      .send({ ids: bulkIds });
    expect(bulkRes.status).toBe(200);
    expect(bulkRes.body.deletedCount).toBe(2);

    expect(
      (await agent.post("/api/employees/import").send({ employees: [] })).status
    ).toBe(400);
  });

  it("uploads employee photos via multer, serves static URL, excludes photo from list, and rejects invalid/base64 photos", async () => {
    const base64Res = await agent.post("/api/employees").send(
      buildValidEmployee({
        photo: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB"
      })
    );
    expect(base64Res.status).toBe(400);

    const payload = buildValidEmployee();
    const multipartCreate = agent.post("/api/employees");
    for (const [k, v] of Object.entries(payload)) {
      if (v === undefined || v === null) continue;
      multipartCreate.field(
        k,
        Array.isArray(v) ? JSON.stringify(v) : String(v)
      );
    }
    const fakePng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a
    ]);
    multipartCreate.attach("photo", fakePng, {
      filename: "avatar.png",
      contentType: "image/png"
    });

    const created = await multipartCreate;
    expect(created.status).toBe(201);
    const photoUrl = created.body.employee.photo;
    expect(photoUrl).toMatch(/^\/uploads\/employees\/[a-f0-9-]+\.png$/);

    // Static route serves uploaded photo
    const staticRes = await request(app).get(photoUrl);
    expect(staticRes.status).toBe(200);

    // List query excludes photo while detail query includes it
    const listRes = await agent.get("/api/employees");
    expect(listRes.status).toBe(200);
    expect(listRes.body.employees[0].photo).toBeUndefined();

    const detailRes = await agent.get(
      `/api/employees/${created.body.employee.id}`
    );
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.employee.photo).toBe(photoUrl);

    // Reject disallowed file type
    const badMimeReq = agent
      .put(`/api/employees/${created.body.employee.id}`)
      .field("employeeCode", payload.employeeCode)
      .field("name", payload.name)
      .attach("photo", Buffer.from("not an image"), {
        filename: "script.txt",
        contentType: "text/plain"
      });
    expect((await badMimeReq).status).toBe(400);

    // Delete employee cleans up uploaded photo file
    const delRes = await agent.delete(
      `/api/employees/${created.body.employee.id}`
    );
    expect(delRes.status).toBe(200);
    expect((await request(app).get(photoUrl)).status).toBe(404);
  });

  it("downloads an Excel template, imports employees from .xlsx, and exports error workbooks", async () => {
    const parseBinary = (response, callback) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
      response.on("end", () => callback(null, Buffer.concat(chunks)));
    };

    expect((await request(app).get("/api/employees/template")).status).toBe(
      401
    );
    const employeeAgent = await createAuthedAgent("employee");
    expect((await employeeAgent.get("/api/employees/template")).status).toBe(
      403
    );

    const existingRes = await agent
      .post("/api/employees")
      .send(buildValidEmployee({ employeeCode: "0001", userId: "0001" }));
    expect(existingRes.status).toBe(201);

    const templateRes = await agent
      .get("/api/employees/template")
      .buffer(true)
      .parse(parseBinary);
    expect(templateRes.status).toBe(200);
    expect(templateRes.headers["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    expect(templateRes.headers["content-disposition"]).toContain(
      "shayona-emp-upload-template.xlsx"
    );

    const templateWb = new ExcelJS.Workbook();
    await templateWb.xlsx.load(templateRes.body);
    const sheet = templateWb.getWorksheet("Employees");
    expect(sheet).toBeDefined();
    expect(sheet.getRow(1).getCell(1).value).toBe("employeeCode");
    expect(sheet.getRow(1).getCell(2).value).toBe("name");
    expect(sheet.getRow(2).getCell(1).value).toBe("0001");

    // Add a valid new employee row and an invalid row to the workbook
    const headers = sheet.getRow(1).values.slice(1);
    const validEmp = buildValidEmployee({
      employeeCode: "0002",
      userId: "0002",
      name: "Excel Imported Employee",
      email: "excel2@example.com",
      swipeCardNo: "CARD-EXCEL-2"
    });
    sheet.addRow(headers.map((key) => validEmp[key] ?? ""));
    const invalidEmp = buildValidEmployee({
      employeeCode: "0003",
      userId: "0003",
      name: "Bad Aadhaar Employee",
      aadhaarNo: "123"
    });
    sheet.addRow(headers.map((key) => invalidEmp[key] ?? ""));

    const uploadBuffer = await templateWb.xlsx.writeBuffer();
    const importRes = await agent
      .post("/api/employees/import-workbook")
      .attach("employeeWorkbook", Buffer.from(uploadBuffer), {
        filename: "employees.xlsx",
        contentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      });
    expect(importRes.status).toBe(200);
    expect(importRes.body).toMatchObject({
      created: 1,
      skipped: 1
    });
    expect(importRes.body.errorRows).toHaveLength(1);

    const errorWbRes = await agent
      .post("/api/employees/import-errors-workbook")
      .send({ errorRows: importRes.body.errorRows })
      .buffer(true)
      .parse(parseBinary);
    expect(errorWbRes.status).toBe(200);
    expect(errorWbRes.headers["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    const errorWb = new ExcelJS.Workbook();
    await errorWb.xlsx.load(errorWbRes.body);
    const errSheet = errorWb.getWorksheet("Import Errors");
    expect(errSheet.getRow(1).getCell(1).value).toBe("importRow");
    expect(errSheet.getRow(1).getCell(2).value).toBe("importError");
  });
});
