import { useCallback, useMemo, useState } from "react";
import {
  CalendarDays,
  Clock3,
  ChevronDown,
  Download,
  FileText,
  FileUp,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { DataTable, DataTablePagination } from "@/components/ui/table";
import { useGetDepartmentsQuery } from "@/features/department/departmentApi";
import { useGetEmployeesQuery } from "@/features/employees/employeeApi";
import { useDebouncedValue } from "@/utils/useDebouncedValue";
import {
  downloadAttendanceWorkbookFile,
  downloadPeriodicAttendanceReportFile,
  useGetAttendanceQuery,
  useGetAttendancePunchesQuery,
  useCreateManualAttendanceMutation,
  useDeleteAttendancePunchMutation,
  useDeleteAttendancePunchPairMutation,
  useDeleteAttendancePunchesMutation,
  useImportAttendanceWorkbookMutation,
  useUpdateAttendancePunchMutation,
} from "./attendanceApi";

const MAX_WORKBOOK_BYTES = 10 * 1024 * 1024;
const MAX_MANUAL_PUNCH_PAIRS = 4;

function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function AttendancePage() {
  const [date, setDate] = useState(getToday);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [workbookFile, setWorkbookFile] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [manualDepartment, setManualDepartment] = useState("");
  const [manualEmployeeId, setManualEmployeeId] = useState("");
  const [manualPunchPairs, setManualPunchPairs] = useState([
    { checkIn: "", checkOut: "" },
  ]);
  const [manualCheckOutNextDay, setManualCheckOutNextDay] = useState(false);
  const [manualErrors, setManualErrors] = useState({});
  const [reportFromDate, setReportFromDate] = useState(
    () => `${getToday().slice(0, 7)}-01`,
  );
  const [reportToDate, setReportToDate] = useState(getToday);
  const [reportDepartment, setReportDepartment] = useState("");
  const [reportEmployeeId, setReportEmployeeId] = useState("");
  const [isDownloadingPeriodicReport, setIsDownloadingPeriodicReport] =
    useState(false);
  const [isDownloadingWorkbook, setIsDownloadingWorkbook] = useState(false);
  const [downloadingEmployeeReportId, setDownloadingEmployeeReportId] =
    useState("");
  const [selectedAttendance, setSelectedAttendance] = useState(null);
  const [editingPunchId, setEditingPunchId] = useState("");
  const [editingPunchDate, setEditingPunchDate] = useState("");
  const [editingPunchTime, setEditingPunchTime] = useState("");
  const [confirmingDeletePunchId, setConfirmingDeletePunchId] = useState("");
  const [confirmingDeletePairKey, setConfirmingDeletePairKey] = useState("");
  const [confirmingDeleteAllPunches, setConfirmingDeleteAllPunches] =
    useState(false);

  const { data, isFetching, error, refetch } = useGetAttendanceQuery(
    { date, search, page, limit: pageSize },
    {
      skip: !date,
    },
  );
  const [importWorkbook, { isLoading: isImportingWorkbook }] =
    useImportAttendanceWorkbookMutation();
  const [createManualAttendance, { isLoading: isSavingManual }] =
    useCreateManualAttendanceMutation();
  const [updatePunch, { isLoading: isUpdatingPunch }] =
    useUpdateAttendancePunchMutation();
  const [deletePunch, { isLoading: isDeletingPunch }] =
    useDeleteAttendancePunchMutation();
  const [deletePunchPair, { isLoading: isDeletingPunchPair }] =
    useDeleteAttendancePunchPairMutation();
  const [deletePunches, { isLoading: isDeletingAllPunches }] =
    useDeleteAttendancePunchesMutation();
  const {
    data: punchDetails,
    isLoading: isLoadingPunches,
    error: punchesError,
    refetch: refetchPunches,
  } = useGetAttendancePunchesQuery(
    { employeeId: selectedAttendance?.employeeId, date },
    { skip: !selectedAttendance },
  );
  const { data: departmentsData } = useGetDepartmentsQuery({
    activeOnly: true,
    limit: 500,
  });
  const {
    data: employeesData,
    isLoading: isLoadingEmployees,
    error: employeesError,
  } = useGetEmployeesQuery({ limit: 500 });
  const employees = employeesData?.employees || [];
  const activeEmployees = employees.filter(
    (employee) => !employee.status || employee.status === "Active",
  );
  const normalizeDepartmentKey = (value) =>
    String(value || "").trim().toLowerCase();
  const departmentMap = new Map();
  const departmentIdByKey = new Map();
  for (const department of departmentsData?.departments || []) {
    const deptName = String(
      department.DepartmentName || department.departmentName || "",
    ).trim();
    const key = normalizeDepartmentKey(deptName);
    if (!key) continue;
    if (!departmentMap.has(key)) {
      departmentMap.set(key, deptName);
    }
    if (department.id && !departmentIdByKey.has(key)) {
      departmentIdByKey.set(key, String(department.id));
    }
  }
  const departments = Array.from(departmentMap.values()).sort((a, b) =>
    a.localeCompare(b),
  );
  const matchesDepartment = (employee, selectedDepartment) => {
    const targetKey = normalizeDepartmentKey(selectedDepartment);
    if (!targetKey) return true;
    if (normalizeDepartmentKey(employee.departmentName) === targetKey) {
      return true;
    }
    const targetDeptId = departmentIdByKey.get(targetKey);
    return Boolean(
      targetDeptId &&
        String(employee.departmentId || "").trim() === targetDeptId,
    );
  };
  const departmentEmployees = manualDepartment
    ? activeEmployees.filter((employee) =>
        matchesDepartment(employee, manualDepartment),
      )
    : activeEmployees;
  const reportEmployees = reportDepartment
    ? employees.filter((employee) =>
        matchesDepartment(employee, reportDepartment),
      )
    : employees;

  const attendance = data?.attendance || [];
  const pagination = data?.pagination || {
    total: 0,
    page,
    limit: pageSize,
    totalPages: 1,
  };
  const stats = data?.stats || {
    employeesPresent: 0,
    totalPunches: 0,
    singlePunchEmployees: 0,
  };

  const handleSingleEmployeeReportDownload = useCallback(
    async (item) => {
      if (!reportFromDate || !reportToDate) {
        toast.error("Choose both from and to dates for the periodic report.");
        return;
      }
      if (reportFromDate > reportToDate) {
        toast.error("From date cannot be after To date.");
        return;
      }

      setDownloadingEmployeeReportId(item.employeeId);
      try {
        await downloadPeriodicAttendanceReportFile({
          fromDate: reportFromDate,
          toDate: reportToDate,
          employeeId: item.employeeId,
          employeeCode: item.employeeCode || "",
        });
        toast.success(`Periodic report downloaded for ${item.name}.`);
      } catch (requestError) {
        toast.error(
          requestError?.message ||
            "Unable to download the periodic attendance report.",
        );
      } finally {
        setDownloadingEmployeeReportId("");
      }
    },
    [reportFromDate, reportToDate],
  );

  const columns = useMemo(
    () => [
      {
        key: "employee",
        header: "Employee",
        render: (item) => (
          <div>
            <div className="font-semibold text-foreground">{item.name}</div>
            <div className="text-xs text-muted-foreground">
              {item.employeeCode}
              {item.departmentName ? ` · ${item.departmentName}` : ""}
            </div>
          </div>
        ),
      },
      {
        key: "punches",
        header: "Punches",
        render: (item) => (
          <Badge variant={item.punchCount === 1 ? "gold" : "secondary"}>
            {item.punchCount}
          </Badge>
        ),
      },
      {
        key: "source",
        header: "Source",
        render: (item) => {
          const manualPunchCount = Number(item.manualPunchCount || 0);
          const excelPunchCount = Number(item.excelPunchCount || 0);
          const devicePunchCount =
            item.punchCount - manualPunchCount - excelPunchCount;
          const sourceCount = [
            manualPunchCount > 0,
            excelPunchCount > 0,
            devicePunchCount > 0,
          ].filter(Boolean).length;
          const source =
            sourceCount > 1
              ? "Mixed"
              : manualPunchCount > 0
                ? "Manual"
                : excelPunchCount > 0
                  ? "Excel"
                  : "Device";
          return (
            <Badge
              variant={
                source === "Manual"
                  ? "gold"
                  : source === "Mixed" || source === "Excel"
                    ? "outline"
                    : "secondary"
              }
            >
              {source}
            </Badge>
          );
        },
      },
      {
        key: "firstPunch",
        header: "First punch",
        cellClassName: "font-mono text-xs",
        render: (item) => item.firstPunch || "—",
      },
      {
        key: "lastPunch",
        header: "Last punch",
        cellClassName: "font-mono text-xs",
        render: (item) => item.lastPunch || "—",
      },
      {
        key: "actions",
        header: "Actions",
        render: (item) => (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Manage punches for ${item.name}`}
              onClick={() => {
                setSelectedAttendance(item);
                setEditingPunchId("");
                setConfirmingDeletePunchId("");
                setConfirmingDeletePairKey("");
                setConfirmingDeleteAllPunches(false);
              }}
            >
              Manage punches
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Download periodic report for ${item.name}`}
              disabled={
                !reportFromDate ||
                !reportToDate ||
                downloadingEmployeeReportId === item.employeeId
              }
              onClick={() => handleSingleEmployeeReportDownload(item)}
            >
              {downloadingEmployeeReportId === item.employeeId ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Report PDF
            </Button>
          </div>
        ),
      },
    ],
    [
      reportFromDate,
      reportToDate,
      downloadingEmployeeReportId,
      handleSingleEmployeeReportDownload,
    ],
  );

  const handleWorkbookFileChange = (event) => {
    const file = event.target.files?.[0];
    setImportResult(null);
    setWorkbookFile(null);
    if (!file) return;

    if (file.size > MAX_WORKBOOK_BYTES) {
      toast.error("Excel workbook must be 10 MB or smaller.");
      event.target.value = "";
      return;
    }
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      toast.error("Choose an .xlsx attendance workbook.");
      event.target.value = "";
      return;
    }
    setWorkbookFile(file);
  };

  const handleWorkbookImport = async (event) => {
    event.preventDefault();
    if (!workbookFile) {
      toast.error("Choose the completed attendance workbook to import.");
      return;
    }

    try {
      const result = await importWorkbook({
        file: workbookFile,
      }).unwrap();
      setImportResult(result);
      setPage(1);
      toast.success(result.message || "Attendance workbook imported.");
    } catch (requestError) {
      toast.error(
        requestError?.data?.message ||
          "Unable to import the attendance workbook.",
      );
    }
  };

  const handleManualEntry = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!manualEmployeeId) {
      nextErrors.employee = "Please select an employee for manual attendance.";
    }
    if (!manualPunchPairs.some((pair) => pair.checkIn || pair.checkOut)) {
      nextErrors.punchPairs =
        "Enter a check-in time, check-out time, or both.";
    } else {
      const finalPunchPair = [...manualPunchPairs]
        .reverse()
        .find((pair) => pair.checkIn || pair.checkOut);
      if (
        manualCheckOutNextDay &&
        (!finalPunchPair?.checkIn || !finalPunchPair?.checkOut)
      ) {
        nextErrors.punchPairs =
          "Overnight check-out requires both check-in and check-out times.";
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setManualErrors(nextErrors);
      return;
    }

    setManualErrors({});

    try {
      const result = await createManualAttendance({
        employeeId: manualEmployeeId,
        date,
        punchPairs: manualPunchPairs,
        checkOutNextDay: manualCheckOutNextDay,
      }).unwrap();
      setManualPunchPairs([{ checkIn: "", checkOut: "" }]);
      setManualCheckOutNextDay(false);
      toast.success(result.message || "Manual attendance saved.");
    } catch (requestError) {
      toast.error(
        requestError?.data?.message || "Unable to save manual attendance.",
      );
    }
  };

  const handleWorkbookDownload = async () => {
    setIsDownloadingWorkbook(true);
    try {
      await downloadAttendanceWorkbookFile({ date });
    } catch (requestError) {
      toast.error(
        requestError?.message || "Unable to download the attendance workbook.",
      );
    } finally {
      setIsDownloadingWorkbook(false);
    }
  };

  const handlePeriodicReportDownload = async () => {
    if (!reportFromDate || !reportToDate) {
      toast.error("Choose both from and to dates for the periodic report.");
      return;
    }
    if (reportFromDate > reportToDate) {
      toast.error("From date cannot be after To date.");
      return;
    }

    setIsDownloadingPeriodicReport(true);
    try {
      const selectedEmp = employees.find(
        (emp) => String(emp.id) === String(reportEmployeeId),
      );
      await downloadPeriodicAttendanceReportFile({
        fromDate: reportFromDate,
        toDate: reportToDate,
        department: reportDepartment,
        employeeId: reportEmployeeId,
        employeeCode: selectedEmp?.employeeCode || "",
      });
      toast.success("Periodic attendance report downloaded.");
    } catch (requestError) {
      toast.error(
        requestError?.message ||
          "Unable to download the periodic attendance report.",
      );
    } finally {
      setIsDownloadingPeriodicReport(false);
    }
  };

  const handleSavePunch = async () => {
    if (!editingPunchId) return;
    if (!editingPunchDate || !editingPunchTime) {
      toast.error("Enter a punch date and time.");
      return;
    }

    try {
      const result = await updatePunch({
        punchId: editingPunchId,
        date: editingPunchDate,
        time: editingPunchTime,
      }).unwrap();
      setEditingPunchId("");
      toast.success(result.message || "Attendance punch updated.");
    } catch (requestError) {
      toast.error(
        requestError?.data?.message || "Unable to update attendance punch.",
      );
    }
  };

  const handleDeletePunch = async (punchId) => {
    try {
      const result = await deletePunch(punchId).unwrap();
      setConfirmingDeletePunchId("");
      toast.success(result.message || "Attendance punch deleted.");
    } catch (requestError) {
      toast.error(
        requestError?.data?.message || "Unable to delete attendance punch.",
      );
    }
  };

  const handleDeletePunchPair = async (punchInId, punchOutId) => {
    try {
      const result = await deletePunchPair({
        punchInId,
        punchOutId,
      }).unwrap();
      setConfirmingDeletePairKey("");
      toast.success(result.message || "Punch-in and punch-out pair deleted.");
    } catch (requestError) {
      toast.error(
        requestError?.data?.message ||
          "Unable to delete the punch-in and punch-out pair.",
      );
    }
  };

  const handleDeleteAllPunches = async () => {
    if (!selectedAttendance) return;

    try {
      const result = await deletePunches({
        employeeId: selectedAttendance.employeeId,
        date,
      }).unwrap();
      setConfirmingDeleteAllPunches(false);
      toast.success(result.message || "All attendance punches deleted.");
    } catch (requestError) {
      toast.error(
        requestError?.data?.message ||
          "Unable to delete all attendance punches.",
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Attendance</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review punches and import a completed employee workbook.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
          <label
            htmlFor="attendance-main-date"
            className="flex w-full flex-col gap-1 text-xs font-medium text-muted-foreground sm:max-w-[190px]"
          >
            Attendance date
            <DatePicker
              id="attendance-main-date"
              ariaLabel="Attendance date"
              align="right"
              value={date}
              onChange={(nextDate) => {
                if (nextDate) {
                  setDate(nextDate);
                  setPage(1);
                }
              }}
            />
          </label>
          <Button
            type="button"
            variant="outline"
            disabled={!date || isDownloadingWorkbook}
            onClick={handleWorkbookDownload}
          >
            {isDownloadingWorkbook ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {isDownloadingWorkbook
              ? "Preparing workbook..."
              : "Download employee workbook"}
          </Button>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <FileUp className="h-5 w-5 text-primary" />
          <div>
            <h2 className="font-semibold text-foreground">
              Import employee workbook
            </h2>
            <p className="text-xs text-muted-foreground">
              Download the employee workbook above, enter the punch times, and
              upload it here. Duplicate punches are ignored.
            </p>
          </div>
        </div>

        <form onSubmit={handleWorkbookImport} className="mt-4 space-y-3">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
            Completed Excel attendance workbook (maximum 10 MB)
            <Input
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={handleWorkbookFileChange}
              disabled={isImportingWorkbook}
              className="h-auto py-2"
            />
          </label>
          {workbookFile && (
            <div className="text-xs text-muted-foreground">
              Selected:{" "}
              <span className="font-semibold">{workbookFile.name}</span>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Upload the workbook downloaded above after entering punch times.
            Punches are stored against the Date entered in the workbook.
          </p>
          <Button type="submit" disabled={!workbookFile || isImportingWorkbook}>
            {isImportingWorkbook ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileUp className="h-4 w-4" />
            )}
            {isImportingWorkbook
              ? "Importing workbook..."
              : "Import Excel workbook"}
          </Button>
        </form>

        {importResult && (
          <div className="mt-4 rounded-lg border border-border bg-[#f8fcfe] p-3 text-sm">
            <div className="font-semibold text-foreground">
              {importResult.message}
            </div>
            {importResult.errors?.length > 0 && (
              <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-muted-foreground">
                {importResult.errors.slice(0, 5).map((item) => (
                  <li key={`${item.rowNumber}-${item.message}`}>
                    Row {item.rowNumber}: {item.message}
                  </li>
                ))}
                {importResult.errorsTruncated && (
                  <li>Additional row errors were omitted.</li>
                )}
              </ul>
            )}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            <div>
              <h2 className="font-semibold text-foreground">
                Periodic attendance report
              </h2>
              <p className="text-xs text-muted-foreground">
                Download a printable PDF periodic report with DateTm, InTime,
                OutTime, Shift, Indate, OutDate, WrkHrs, and Total hours.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label
            htmlFor="periodic-report-from-date"
            className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground"
          >
            From date
            <DatePicker
              id="periodic-report-from-date"
              ariaLabel="From date"
              value={reportFromDate}
              onChange={(nextDate) => {
                if (nextDate) setReportFromDate(nextDate);
              }}
              disabled={isDownloadingPeriodicReport}
            />
          </label>
          <label
            htmlFor="periodic-report-to-date"
            className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground"
          >
            To date
            <DatePicker
              id="periodic-report-to-date"
              ariaLabel="To date"
              value={reportToDate}
              onChange={(nextDate) => {
                if (nextDate) setReportToDate(nextDate);
              }}
              disabled={isDownloadingPeriodicReport}
            />
          </label>
          <SearchableDropdown
            id="periodic-report-department"
            label="Report department"
            options={departments.map((department) => ({
              value: department,
              label: department,
            }))}
            value={reportDepartment}
            placeholder="All departments"
            emptyText="No departments found."
            disabled={isLoadingEmployees || isDownloadingPeriodicReport}
            onChange={(value) => {
              setReportDepartment(value);
              setReportEmployeeId("");
            }}
          />
          <SearchableDropdown
            id="periodic-report-employee"
            label="Report employee"
            options={reportEmployees.map((employee) => ({
              value: String(employee.id),
              label: `${employee.employeeCode} - ${employee.name}`,
            }))}
            value={reportEmployeeId}
            placeholder={
              isLoadingEmployees ? "Loading employees..." : "All employees"
            }
            emptyText="No employees found."
            disabled={isLoadingEmployees || isDownloadingPeriodicReport}
            onChange={setReportEmployeeId}
          />
        </div>

        <div className="mt-4">
          <Button
            type="button"
            variant="outline"
            disabled={
              !reportFromDate || !reportToDate || isDownloadingPeriodicReport
            }
            onClick={handlePeriodicReportDownload}
          >
            {isDownloadingPeriodicReport ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {isDownloadingPeriodicReport
              ? "Preparing periodic report..."
              : "Download periodic report"}
          </Button>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <Clock3 className="h-5 w-5 text-primary" />
          <div>
            <h2 className="font-semibold text-foreground">
              Manual attendance entry
            </h2>
            <p className="text-xs text-muted-foreground">
              Add missing punches without replacing device records. The entry
              uses the selected attendance date.
            </p>
          </div>
        </div>

        <form onSubmit={handleManualEntry} noValidate className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <SearchableDropdown
              id="manual-department"
              label="Department"
              options={departments.map((department) => ({
                value: department,
                label: department,
              }))}
              value={manualDepartment}
              placeholder="Search departments..."
              emptyText="No departments found."
              disabled={isLoadingEmployees || isSavingManual}
              onChange={(value) => {
                setManualDepartment(value);
                setManualEmployeeId("");
              }}
            />
            <div>
              <SearchableDropdown
                id="manual-employee"
                label="Employee"
                options={departmentEmployees.map((employee) => ({
                  value: String(employee.id),
                  label: `${employee.employeeCode} - ${employee.name}`,
                }))}
                value={manualEmployeeId}
                placeholder={
                  isLoadingEmployees
                    ? "Loading employees..."
                    : "Search employees..."
                }
                emptyText="No employees found."
                disabled={isLoadingEmployees || isSavingManual}
                hasError={Boolean(manualErrors.employee)}
                onChange={(val) => {
                  setManualEmployeeId(val);
                  if (manualErrors.employee) {
                    setManualErrors((prev) => ({ ...prev, employee: "" }));
                  }
                }}
              />
              {manualErrors.employee && (
                <p role="alert" className="mt-1 text-xs text-brand-magenta">
                  {manualErrors.employee}
                </p>
              )}
              {employeesError && (
                <span className="text-brand-magenta">
                  Unable to load employees.
                </span>
              )}
            </div>
          </div>
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Add up to {MAX_MANUAL_PUNCH_PAIRS} punch pairs for breaks during
              the day.
            </p>
            {manualPunchPairs.map((pair, index) => (
              <div
                key={`manual-punch-pair-${index}`}
                className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
              >
                <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
                  Punch {index + 1} check-in time (optional)
                  <Input
                    type="time"
                    step="1"
                    value={pair.checkIn}
                    onChange={(event) => {
                      setManualPunchPairs((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, checkIn: event.target.value }
                            : item,
                        ),
                      );
                      if (manualErrors.punchPairs) {
                        setManualErrors((prev) => ({ ...prev, punchPairs: "" }));
                      }
                    }}
                    disabled={isSavingManual}
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
                  Punch {index + 1} check-out time (optional)
                  <Input
                    type="time"
                    step="1"
                    value={pair.checkOut}
                    onChange={(event) => {
                      setManualPunchPairs((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, checkOut: event.target.value }
                            : item,
                        ),
                      );
                      if (manualErrors.punchPairs) {
                        setManualErrors((prev) => ({ ...prev, punchPairs: "" }));
                      }
                    }}
                    disabled={isSavingManual}
                  />
                </label>
                {manualPunchPairs.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`Remove punch pair ${index + 1}`}
                    disabled={isSavingManual}
                    onClick={() =>
                      setManualPunchPairs((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            {manualErrors.punchPairs && (
              <p role="alert" className="text-xs text-brand-magenta">
                {manualErrors.punchPairs}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  isSavingManual ||
                  manualPunchPairs.length >= MAX_MANUAL_PUNCH_PAIRS
                }
                onClick={() =>
                  setManualPunchPairs((current) => [
                    ...current,
                    { checkIn: "", checkOut: "" },
                  ])
                }
              >
                <Plus className="h-4 w-4" />
                Add punch pair
              </Button>
              <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <input
                  type="checkbox"
                  checked={manualCheckOutNextDay}
                  onChange={(event) =>
                    setManualCheckOutNextDay(event.target.checked)
                  }
                  disabled={isSavingManual}
                  className="h-4 w-4 accent-primary"
                />
                Final check-out is the next day
              </label>
            </div>
          </div>
          <Button
            type="submit"
            disabled={
              isSavingManual || isLoadingEmployees || activeEmployees.length === 0
            }
          >
            {isSavingManual ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Clock3 className="h-4 w-4" />
            )}
            {isSavingManual ? "Saving..." : "Save manual punches"}
          </Button>
        </form>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Employees with punches"
          value={stats.employeesPresent}
          icon={Users}
        />
        <StatCard
          label="Total punches"
          value={stats.totalPunches}
          icon={Clock3}
        />
        <StatCard
          label="Single-punch records"
          value={stats.singlePunchEmployees}
          icon={CalendarDays}
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#f8fcfe] p-4 sm:px-6">
          <div>
            <h2 className="font-semibold text-foreground">
              Daily punch summary
            </h2>
            <p className="text-xs text-muted-foreground">
              First and last recorded punch for each employee on the selected
              date.
            </p>
          </div>
          <form
            onSubmit={(event) => event.preventDefault()}
            className="flex w-full items-center gap-2 sm:max-w-sm"
          >
            <div className="relative flex-1">
              <label htmlFor="attendance-search" className="sr-only">
                Search attendance
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="attendance-search"
                type="search"
                value={searchInput}
                onChange={(event) => {
                  setSearchInput(event.target.value);
                  setPage(1);
                }}
                placeholder="Search name or employee code..."
                className="pl-9"
              />
            </div>
            <Button type="button" variant="outline" size="sm" onClick={refetch}>
              Refresh
            </Button>
          </form>
        </div>

        <DataTable
          columns={columns}
          rows={attendance}
          getRowKey={(row) => row.employeeId}
          page={page}
          pageSize={pageSize}
          isLoading={isFetching}
          loadingText="Loading attendance..."
          errorMessage={
            error?.data?.message || (error ? "Failed to load attendance." : "")
          }
          onRetry={refetch}
          emptyText="No device punches found for this date."
        />

        <DataTablePagination
          page={page}
          pageSize={pageSize}
          total={pagination.total || 0}
          totalPages={pagination.totalPages || 1}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
          selectId="attendance-page-size"
          itemLabel="employees"
        />
      </section>

      <Modal
        open={Boolean(selectedAttendance)}
        title="Manage attendance punches"
        subtitle={
          selectedAttendance
            ? `${selectedAttendance.employeeCode} - ${selectedAttendance.name} · ${date}`
            : ""
        }
        onClose={() => {
          setSelectedAttendance(null);
          setEditingPunchId("");
          setConfirmingDeletePunchId("");
          setConfirmingDeletePairKey("");
          setConfirmingDeleteAllPunches(false);
        }}
        maxWidthClass="max-w-2xl"
      >
        <div className="max-h-[70vh] space-y-3 overflow-y-auto p-5">
          {punchDetails?.punches?.length > 0 && (
            <div className="space-y-3 rounded-xl border border-border p-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Delete all punches for ${selectedAttendance?.name}`}
                disabled={
                  isUpdatingPunch ||
                  isDeletingPunch ||
                  isDeletingPunchPair ||
                  isDeletingAllPunches ||
                  Boolean(editingPunchId)
                }
                onClick={() => {
                  setEditingPunchId("");
                  setConfirmingDeletePunchId("");
                  setConfirmingDeletePairKey("");
                  setConfirmingDeleteAllPunches(true);
                }}
              >
                {isDeletingAllPunches ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Delete all punches
              </Button>
              {confirmingDeleteAllPunches && (
                <div
                  role="alertdialog"
                  aria-label="Confirm deletion of all attendance punches"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-destructive/5 p-3"
                >
                  <span className="text-sm text-foreground">
                    Delete all {punchDetails.punches.length} punches for this
                    employee on {date}? This cannot be undone.
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isDeletingAllPunches}
                      onClick={() => setConfirmingDeleteAllPunches(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isDeletingAllPunches}
                      onClick={handleDeleteAllPunches}
                    >
                      {isDeletingAllPunches ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      Confirm delete all
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
          {isLoadingPunches ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading punches...
            </div>
          ) : punchesError ? (
            <div className="space-y-3 py-4">
              <p className="text-sm text-brand-magenta">
                {punchesError?.data?.message ||
                  "Unable to load attendance punches."}
              </p>
              <Button type="button" variant="outline" onClick={refetchPunches}>
                Retry
              </Button>
            </div>
          ) : punchDetails?.punches?.length ? (
            <div
              role="group"
              aria-label="Attendance punch pairs"
              className="grid gap-3 sm:grid-cols-2"
            >
              {punchDetails.punches.map((punch, index) => {
                const pairedPunch =
                  index % 2 === 0 ? punchDetails.punches[index + 1] : null;
                const pairKey = pairedPunch
                  ? `${punch.id}:${pairedPunch.id}`
                  : "";
                const punchType = index % 2 === 0 ? "Punch In" : "Punch Out";

                const isEditingThisPunch = editingPunchId === punch.id;

                return (
                  <div
                    key={punch.id}
                    className={`min-w-0 rounded-xl border border-border p-3 ${
                      isEditingThisPunch ? "sm:col-span-2 bg-[#f8fcfe]" : ""
                    }`}
                  >
                    {isEditingThisPunch ? (
                      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] sm:items-end">
                        <label
                          htmlFor="attendance-edit-punch-date"
                          className="flex flex-col gap-1 text-xs font-medium text-muted-foreground"
                        >
                          Date
                          <DatePicker
                            id="attendance-edit-punch-date"
                            ariaLabel="Date"
                            value={editingPunchDate}
                            onChange={(nextDate) =>
                              setEditingPunchDate(nextDate)
                            }
                            disabled={isUpdatingPunch}
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                          Time
                          <Input
                            type="time"
                            step="1"
                            value={editingPunchTime}
                            onChange={(event) =>
                              setEditingPunchTime(event.target.value)
                            }
                            disabled={isUpdatingPunch}
                          />
                        </label>
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleSavePunch}
                          disabled={isUpdatingPunch || isDeletingPunch}
                        >
                          {isUpdatingPunch ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="h-4 w-4" />
                          )}
                          Save
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingPunchId("")}
                          disabled={isUpdatingPunch}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="font-mono text-sm font-semibold text-foreground">
                              {punch.date} {punch.time}
                            </div>
                            <Badge variant="secondary">{punchType}</Badge>
                            <Badge
                              variant={
                                punch.source === "manual"
                                  ? "gold"
                                  : punch.source === "excel"
                                    ? "outline"
                                    : "secondary"
                              }
                            >
                              {punch.source === "manual"
                                ? "Manual"
                                : punch.source === "excel"
                                  ? "Excel"
                                  : "Device"}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              aria-label={`Edit ${punchType} ${punch.date} ${punch.time}`}
                              disabled={
                                isUpdatingPunch ||
                                isDeletingPunch ||
                                isDeletingPunchPair ||
                                isDeletingAllPunches ||
                                confirmingDeleteAllPunches
                              }
                              onClick={() => {
                                setEditingPunchId(punch.id);
                                setEditingPunchDate(punch.date);
                                setEditingPunchTime(punch.time);
                                setConfirmingDeletePunchId("");
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              aria-label={`Delete ${punchType} ${punch.date} ${punch.time}`}
                              disabled={
                                isUpdatingPunch ||
                                isDeletingPunch ||
                                isDeletingPunchPair ||
                                isDeletingAllPunches ||
                                confirmingDeleteAllPunches
                              }
                              onClick={() => {
                                setConfirmingDeletePairKey("");
                                setConfirmingDeleteAllPunches(false);
                                setConfirmingDeletePunchId(punch.id);
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </Button>
                            {pairedPunch && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-label={`Delete pair ${punch.date} ${punch.time} and ${pairedPunch.date} ${pairedPunch.time}`}
                                disabled={
                                  isUpdatingPunch ||
                                  isDeletingPunch ||
                                  isDeletingPunchPair ||
                                  isDeletingAllPunches ||
                                  confirmingDeleteAllPunches ||
                                  Boolean(editingPunchId)
                                }
                                onClick={() => {
                                  setConfirmingDeletePunchId("");
                                  setConfirmingDeleteAllPunches(false);
                                  setConfirmingDeletePairKey(pairKey);
                                }}
                              >
                                <Trash2 className="h-4 w-4" />
                                Delete pair
                              </Button>
                            )}
                          </div>
                        </div>
                        {confirmingDeletePunchId === punch.id && (
                          <div
                            role="alertdialog"
                            aria-label="Confirm punch deletion"
                            className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-destructive/5 p-3"
                          >
                            <span className="text-sm text-foreground">
                              Delete this punch permanently?
                            </span>
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isDeletingPunch}
                                onClick={() => setConfirmingDeletePunchId("")}
                              >
                                Cancel
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                disabled={isDeletingPunch}
                                onClick={() => handleDeletePunch(punch.id)}
                              >
                                {isDeletingPunch ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                                Confirm delete
                              </Button>
                            </div>
                          </div>
                        )}
                        {pairedPunch && confirmingDeletePairKey === pairKey && (
                          <div
                            role="alertdialog"
                            aria-label="Confirm punch pair deletion"
                            className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-destructive/5 p-3"
                          >
                            <span className="text-sm text-foreground">
                              Delete Punch In at {punch.date} {punch.time} and
                              Punch Out at {pairedPunch.date} {pairedPunch.time}
                              ?
                            </span>
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isDeletingPunchPair}
                                onClick={() => setConfirmingDeletePairKey("")}
                              >
                                Cancel
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                disabled={isDeletingPunchPair}
                                onClick={() =>
                                  handleDeletePunchPair(
                                    punch.id,
                                    pairedPunch.id,
                                  )
                                }
                              >
                                {isDeletingPunchPair ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                                Confirm delete pair
                              </Button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-6 text-sm text-muted-foreground">
              No punches are recorded for this employee on this date.
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}

function SearchableDropdown({
  id,
  label,
  options,
  value,
  placeholder,
  emptyText,
  disabled,
  hasError = false,
  onChange,
}) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const selectedOption = options.find((option) => option.value === value);
  const filteredOptions = options.filter((option) =>
    option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  const listId = `${id}-options`;

  const selectOption = (option) => {
    onChange(option.value);
    setQuery("");
    setActiveIndex(-1);
    setIsOpen(false);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setIsOpen(false);
      setQuery("");
      setActiveIndex(-1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) =>
        Math.min(index + 1, filteredOptions.length - 1),
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) =>
        index <= 0 ? Math.max(filteredOptions.length - 1, 0) : index - 1,
      );
    } else if (event.key === "Enter" && isOpen) {
      event.preventDefault();
      if (activeIndex >= 0 && filteredOptions[activeIndex]) {
        selectOption(filteredOptions[activeIndex]);
      }
    }
  };

  return (
    <div className="relative flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <Input
          id={id}
          type="search"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-activedescendant={
            activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined
          }
          aria-invalid={hasError}
          disabled={disabled}
          className={
            hasError
              ? "border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20"
              : undefined
          }
          placeholder={placeholder}
          value={isOpen ? query : selectedOption?.label || ""}
          onFocus={() => {
            setQuery("");
            setActiveIndex(-1);
            setIsOpen(true);
          }}
          onBlur={() => {
            setIsOpen(false);
            setQuery("");
            setActiveIndex(-1);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(-1);
            setIsOpen(true);
            if (value) onChange("");
          }}
          onKeyDown={handleKeyDown}
        />
        {selectedOption ? (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-accent"
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onChange("");
              setQuery("");
              setActiveIndex(-1);
              setIsOpen(false);
            }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        )}
      </div>
      {isOpen && !disabled && (
        <div
          id={listId}
          role="listbox"
          aria-label={`${label} options`}
          className="absolute top-full z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-border bg-card py-1 shadow-lg"
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option, index) => (
              <div
                id={`${id}-option-${index}`}
                key={option.value}
                role="option"
                aria-selected={option.value === value}
                className={`cursor-pointer px-3 py-2 text-sm text-foreground ${
                  index === activeIndex || option.value === value
                    ? "bg-accent"
                    : "hover:bg-accent"
                }`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectOption(option)}
              >
                {option.label}
              </div>
            ))
          ) : (
            <div role="status" className="px-3 py-2 text-sm">
              {emptyText}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, icon: Icon }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        <span>{label}</span>
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="mt-1.5 text-2xl font-bold text-foreground">{value}</div>
    </div>
  );
}
