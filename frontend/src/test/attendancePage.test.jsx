import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { toast } from "sonner";
import authReducer from "@/features/auth/authSlice";
import { AttendancePage } from "@/features/attendance/AttendancePage";
import { baseApi } from "@/services/baseApi";

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe("AttendancePage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it(
    "loads the selected day summary and searches attendance through the API",
    async () => {
    const requestedUrls = [];
    const downloads = [];
    const manualRequests = [];
    const updatedPunchRequests = [];
    const deletedPunchIds = [];
    const deletedPairIds = [];
    const deletedAllPunchRequests = [];
    const punchFixtures = [
      { id: "11", time: "08:00:00", source: "manual" },
      { id: "12", time: "12:00:00", source: "device" },
      { id: "13", time: "13:00:00", source: "excel" },
      { id: "14", time: "17:00:00", source: "device" },
    ];
    const showError = vi.spyOn(toast, "error");
    const NativeURL = globalThis.URL;
    vi.stubGlobal(
      "URL",
      Object.assign(class URLMock extends NativeURL {}, {
        createObjectURL: vi.fn(() => "blob:attendance-template"),
        revokeObjectURL: vi.fn(),
      }),
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      function () {
        downloads.push({ href: this.href, filename: this.download });
      },
    );
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.url;
      requestedUrls.push(url);
      if (url.includes("/api/attendance/template")) {
        return new Response("workbook", {
          status: 200,
          headers: {
            "Content-Type":
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          },
        });
      }
      if (url.includes("/api/attendance/periodic-report/pdf")) {
        return new Response("%PDF-1.4 periodic", {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
          },
        });
      }
      if (url.includes("/api/attendance/import-workbook")) {
        return new Response(
          JSON.stringify({
            success: true,
            message: "Import complete: 6 punches added",
            imported: 6,
            duplicates: 0,
            skipped: 0,
            errorCount: 0,
            errors: [],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      if (url.includes("/api/attendance/punches?")) {
        if (input.method === "DELETE") {
          const requestUrl = new URL(url);
          deletedAllPunchRequests.push(
            `${requestUrl.pathname}${requestUrl.search}`,
          );
          const deletedCount = punchFixtures.length;
          punchFixtures.splice(0);
          return new Response(
            JSON.stringify({
              success: true,
              message: `${deletedCount} attendance punch(es) deleted`,
              deletedCount,
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        const requestDate = new URLSearchParams(url.split("?")[1]).get("date");
        return new Response(
          JSON.stringify({
            success: true,
            employee: {
              id: "1",
              employeeCode: "E001",
              name: "Kiranbhai Patel",
            },
            punches: punchFixtures.map((punch) => ({
              ...punch,
              date: requestDate,
            })),
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      if (url.includes("/api/attendance/punches/pair?")) {
        const requestUrl = new URL(url);
        const punchInId = requestUrl.searchParams.get("punchInId");
        const punchOutId = requestUrl.searchParams.get("punchOutId");
        deletedPairIds.push([punchInId, punchOutId]);
        [punchInId, punchOutId].forEach((id) => {
          const index = punchFixtures.findIndex((punch) => punch.id === id);
          if (index >= 0) punchFixtures.splice(index, 1);
        });
        return new Response(
          JSON.stringify({
            success: true,
            message: "Punch-in and punch-out pair deleted",
            deletedCount: 2,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      if (url.includes("/api/attendance/punches/")) {
        if (input.method === "PATCH") {
          const updatedPunch = await input.clone().json();
          updatedPunchRequests.push(updatedPunch);
          const punchId = url.split("/").pop();
          const punch = punchFixtures.find((item) => item.id === punchId);
          if (punch) punch.time = updatedPunch.time;
          return new Response(
            JSON.stringify({
              success: true,
              message: "Attendance punch updated",
              updated: true,
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          );
        }
        const punchId = url.split("/").pop();
        deletedPunchIds.push(punchId);
        const punchIndex = punchFixtures.findIndex(
          (punch) => punch.id === punchId,
        );
        if (punchIndex >= 0) punchFixtures.splice(punchIndex, 1);
        return new Response(
          JSON.stringify({
            success: true,
            message: "Attendance punch deleted",
            deleted: true,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      if (url.includes("/api/attendance/manual")) {
        if (typeof input !== "string" && typeof input.clone === "function") {
          manualRequests.push(await input.clone().json());
        }
        return new Response(
          JSON.stringify({
            success: true,
            message: "Manual attendance saved: 4 punches added",
            created: 4,
            duplicates: 0,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      if (url.includes("/api/departments")) {
        return new Response(
          JSON.stringify({
            success: true,
            departments: [
              {
                id: "1",
                DepartmentCode: "DEP-001",
                DepartmentName: "STAFF",
                status: "Active",
              },
              {
                id: "2",
                DepartmentCode: "DEP-002",
                DepartmentName: "Sales",
                status: "Active",
              },
            ],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      const body = url.includes("/api/employees")
        ? {
            success: true,
            employees: [
              {
                id: "1",
                employeeCode: "E001",
                name: "Kiranbhai Patel",
                departmentName: "STAFF",
              },
              {
                id: "2",
                employeeCode: "E002",
                name: "Priya Sharma",
                departmentName: "Sales",
              },
            ],
          }
        : {
            success: true,
            attendance: [
              {
                employeeId: "1",
                employeeCode: "E001",
                name: "Kiranbhai Patel",
                departmentName: "STAFF",
                date: "2026-12-01",
                punchCount: 2,
                firstPunch: "08:00:00",
                lastPunch: "17:00:00",
              },
            ],
            pagination: { total: 1, page: 1, limit: 10, totalPages: 1 },
            stats: {
              employeesPresent: 1,
              totalPunches: 2,
              singlePunchEmployees: 0,
            },
          };
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    render(
      <Provider store={createTestStore()}>
        <AttendancePage />
      </Provider>,
    );

    expect(await screen.findByText("Kiranbhai Patel")).toBeInTheDocument();
    expect(screen.getByText("08:00:00")).toBeInTheDocument();
    expect(
      requestedUrls.some((url) => url.includes("/api/attendance?date=")),
    ).toBe(true);

    const date = screen.getByLabelText("Attendance date").value;
    fireEvent.click(
      screen.getByRole("button", { name: "Download employee workbook" }),
    );
    await waitFor(() => {
      expect(
        requestedUrls.some((url) =>
          url.includes(`/api/attendance/template?date=${date}`),
        ),
      ).toBe(true);
      expect(showError).not.toHaveBeenCalled();
      expect(URL.createObjectURL).toHaveBeenCalledOnce();
      expect(downloads).toEqual([
        {
          href: "blob:attendance-template",
          filename: `attendance-template-${date}.xlsx`,
        },
      ]);
    });

    const reportDepartmentSelect = screen.getByRole("combobox", {
      name: "Report department",
    });
    const reportEmployeeSelect = screen.getByRole("combobox", {
      name: "Report employee",
    });
    fireEvent.focus(reportDepartmentSelect);
    fireEvent.click(screen.getByRole("option", { name: "STAFF" }));
    fireEvent.focus(reportEmployeeSelect);
    expect(
      screen.getByRole("option", { name: "E001 - Kiranbhai Patel" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "E002 - Priya Sharma" }),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("option", { name: "E001 - Kiranbhai Patel" }),
    );
    const fromDate = screen.getByLabelText("From date").value;
    const toDate = screen.getByLabelText("To date").value;
    fireEvent.click(
      screen.getByRole("button", { name: "Download periodic report" }),
    );
    await waitFor(() => {
      expect(
        requestedUrls.some((url) =>
          url.includes(
            `/api/attendance/periodic-report/pdf?fromDate=${fromDate}&toDate=${toDate}&department=STAFF&employeeId=1`,
          ),
        ),
      ).toBe(true);
      expect(showError).not.toHaveBeenCalled();
      expect(downloads.at(-1)).toEqual({
        href: "blob:attendance-template",
        filename:
          fromDate === toDate
            ? `Periodic-Report-E001-${fromDate}.pdf`
            : `Periodic-Report-E001-${fromDate}_to_${toDate}.pdf`,
      });
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Download periodic report for Kiranbhai Patel",
      }),
    );
    await waitFor(() => {
      expect(
        requestedUrls.some((url) =>
          url.includes(
            `/api/attendance/periodic-report/pdf?fromDate=${fromDate}&toDate=${toDate}&employeeId=1`,
          ),
        ),
      ).toBe(true);
      expect(downloads.at(-1)).toEqual({
        href: "blob:attendance-template",
        filename:
          fromDate === toDate
            ? `Periodic-Report-E001-${fromDate}.pdf`
            : `Periodic-Report-E001-${fromDate}_to_${toDate}.pdf`,
      });
    });

    const workbookFile = new File(["workbook"], "attendance.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    fireEvent.change(
      screen.getByLabelText(/Completed Excel attendance workbook/),
      { target: { files: [workbookFile] } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Import Excel workbook" }),
    );
    await waitFor(() => {
      expect(
        requestedUrls.some((url) =>
          url.includes("/api/attendance/import-workbook"),
        ),
      ).toBe(true);
      expect(
        screen.getByText("Import complete: 6 punches added"),
      ).toBeInTheDocument();
    });

    const departmentSelect = await screen.findByRole("combobox", {
      name: "Department",
    });
    const employeeSelect = screen.getByRole("combobox", { name: "Employee" });

    fireEvent.focus(departmentSelect);
    fireEvent.change(departmentSelect, { target: { value: "STAFF" } });
    expect(screen.getByRole("option", { name: "STAFF" })).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "Sales" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "STAFF" }));
    expect(employeeSelect).toHaveValue("");
    fireEvent.focus(employeeSelect);
    fireEvent.change(employeeSelect, { target: { value: "E001" } });
    expect(
      screen.getByRole("option", { name: "E001 - Kiranbhai Patel" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "E002 - Priya Sharma" }),
    ).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/search attendance/i), {
      target: { value: "Kiran" },
    });
    await waitFor(() => {
      expect(requestedUrls.some((url) => url.includes("search=Kiran"))).toBe(
        true,
      );
    });

    fireEvent.focus(employeeSelect);
    fireEvent.click(
      screen.getByRole("option", { name: "E001 - Kiranbhai Patel" }),
    );
    fireEvent.change(
      screen.getByLabelText("Punch 1 check-in time (optional)"),
      { target: { value: "08:00" } },
    );
    fireEvent.change(
      screen.getByLabelText("Punch 1 check-out time (optional)"),
      { target: { value: "12:00" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Add punch pair" }));
    fireEvent.change(
      screen.getByLabelText("Punch 2 check-in time (optional)"),
      { target: { value: "13:00" } },
    );
    fireEvent.change(
      screen.getByLabelText("Punch 2 check-out time (optional)"),
      { target: { value: "17:00" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Save manual punches" }),
    );
    await waitFor(() => {
      expect(manualRequests).toEqual([
        {
          employeeId: "1",
          date,
          punchPairs: [
            { checkIn: "08:00", checkOut: "12:00" },
            { checkIn: "13:00", checkOut: "17:00" },
          ],
          checkOutNextDay: false,
        },
      ]);
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Manage punches for Kiranbhai Patel",
      }),
    );
    expect(await screen.findByText(`${date} 08:00:00`)).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Attendance punch pairs" }),
    ).toHaveClass("sm:grid-cols-2");

    fireEvent.click(
      screen.getByRole("button", {
        name: `Edit Punch In ${date} 08:00:00`,
      }),
    );
    fireEvent.change(screen.getByLabelText("Time"), {
      target: { value: "08:15:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(updatedPunchRequests).toEqual([{ date, time: "08:15:00" }]);
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: `Delete pair ${date} 08:15:00 and ${date} 12:00:00`,
      }),
    );
    expect(
      screen.getByRole("alertdialog", { name: "Confirm punch pair deletion" }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Confirm delete pair" }),
    );
    await waitFor(() => expect(deletedPairIds).toEqual([["11", "12"]]));

    expect(await screen.findByText(`${date} 13:00:00`)).toBeInTheDocument();
    expect(screen.getByText("Excel")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: `Delete Punch Out ${date} 17:00:00`,
      }),
    );
    expect(
      screen.getByRole("alertdialog", { name: "Confirm punch deletion" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    await waitFor(() => expect(deletedPunchIds).toEqual(["14"]));

    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete all punches for Kiranbhai Patel",
      }),
    );
    expect(
      screen.getByRole("alertdialog", {
        name: "Confirm deletion of all attendance punches",
      }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete all" }));
    await waitFor(() =>
      expect(deletedAllPunchRequests).toEqual([
        `/api/attendance/punches?employeeId=1&date=${date}`,
      ]),
    );
  }, 15000);
});
