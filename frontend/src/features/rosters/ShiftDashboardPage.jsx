import { useMemo, useState } from "react";
import {
  CalendarDays,
  Calendar as CalendarIcon,
  Clock3,
  LayoutGrid,
  Search,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { DataTable, DataTablePagination } from "@/components/ui/table";
import { ROSTER_TABS } from "@/constants/appConstants";
import { useGetAttendanceQuery } from "@/features/attendance/attendanceApi";
import { DashboardAnalytics } from "@/features/dashboard/DashboardAnalytics";
import {
  useGetEmployeesQuery,
  useUpdateEmployeeMutation,
} from "@/features/employees/employeeApi";
import { useEmployeeMasterOptions } from "@/features/employees/employeeOptions";
import { confirmDiscardChanges } from "@/utils/confirmUnsavedChanges";
import { useDebouncedValue } from "@/utils/useDebouncedValue";
import { MonthlyShiftMatrix } from "./MonthlyShiftMatrix";
import { QuickShiftModal } from "./QuickShiftModal";
import { ShiftCalendarGrid } from "./ShiftCalendarGrid";
import {
  useDeleteRosterAssignmentMutation,
  useGetRosterCalendarQuery,
  useGetRosterMatrixQuery,
  useSaveRosterAssignmentMutation,
} from "./rosterApi";
import {
  MONTH_NAMES,
  buildRosterLookupMap,
  getEmployeeShiftForDate,
  getMonthCalendarCells,
  getMonthDates,
  parseIsoDateLocal,
  toIsoDateString,
} from "./shiftCalendarUtils";

export function ShiftDashboardPage({
  onOpenEmployees,
  onNavigate,
  user,
  canAccessAttendance = true,
  canAccessRoster = true,
}) {
  const [todayStr] = useState(() => toIsoDateString(new Date()));
  const [dashboardTab, setDashboardTab] = useState(() =>
    canAccessAttendance ? "attendance" : canAccessRoster ? "shifts" : "none",
  );
  const [activeTab, setActiveTab] = useState(ROSTER_TABS.CALENDAR);
  const [attendanceDate, setAttendanceDate] = useState(todayStr);
  const [attendanceSearchInput, setAttendanceSearchInput] = useState("");
  const debouncedAttendanceSearch = useDebouncedValue(
    attendanceSearchInput,
    300,
  );
  const [attendancePage, setAttendancePage] = useState(1);
  const [attendancePageSize, setAttendancePageSize] = useState(10);
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);
  const [cursorYear, setCursorYear] = useState(() => new Date().getFullYear());
  const [cursorMonth, setCursorMonth] = useState(() => new Date().getMonth());
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [employeeFilter, setEmployeeFilter] = useState("ALL");
  const [matrixSearchInput, setMatrixSearchInput] = useState("");
  const debouncedMatrixSearch = useDebouncedValue(matrixSearchInput, 300);
  const [matrixPage, setMatrixPage] = useState(1);
  const [matrixPageSize, setMatrixPageSize] = useState(10);

  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [modalInitialSnapshot, setModalInitialSnapshot] = useState(null);
  const [assignScope, setAssignScope] = useState("dates");
  const [modalEmployeeId, setModalEmployeeId] = useState("");
  const [modalStartDate, setModalStartDate] = useState(todayStr);
  const [modalEndDate, setModalEndDate] = useState(todayStr);
  const [modalShiftKey, setModalShiftKey] = useState("general");
  const [modalShiftType, setModalShiftType] = useState("F");
  const [modalShift1, setModalShift1] = useState("NA");
  const [modalNote, setModalNote] = useState("");
  const [modalError, setModalError] = useState("");

  const {
    data: empData,
    isFetching: isLoadingEmployees,
    error: employeesError,
    refetch: refetchEmployees,
  } = useGetEmployeesQuery(
    { limit: 500 },
    { skip: !canAccessRoster || dashboardTab !== "shifts" },
  );

  const {
    data: matrixData,
    isFetching: isLoadingMatrix,
    error: matrixError,
    refetch: refetchMatrix,
  } = useGetRosterMatrixQuery(
    {
      year: cursorYear,
      month: cursorMonth + 1,
      search: debouncedMatrixSearch,
      department: departmentFilter,
      employeeId: employeeFilter,
      page: matrixPage,
      limit: matrixPageSize,
    },
    {
      skip:
        !canAccessRoster ||
        dashboardTab !== "shifts" ||
        activeTab !== ROSTER_TABS.MATRIX,
    },
  );

  const {
    data: rosterData,
    isFetching: isLoadingRosters,
    error: rostersError,
    refetch: refetchRosters,
  } = useGetRosterCalendarQuery(
    {
      year: cursorYear,
      month: cursorMonth + 1,
      department: departmentFilter,
      employeeId: employeeFilter,
    },
    {
      skip:
        !canAccessRoster ||
        dashboardTab !== "shifts" ||
        activeTab !== ROSTER_TABS.CALENDAR,
    },
  );

  const {
    data: attendanceData,
    isFetching: isLoadingAttendance,
    error: attendanceError,
    refetch: refetchAttendance,
  } = useGetAttendanceQuery(
    {
      date: attendanceDate,
      search: debouncedAttendanceSearch,
      page: attendancePage,
      limit: attendancePageSize,
    },
    { skip: !canAccessAttendance || dashboardTab !== "attendance" },
  );

  const [saveRosterAssignment, { isLoading: isSavingRoster }] =
    useSaveRosterAssignmentMutation();
  const [deleteRosterAssignment, { isLoading: isDeletingRoster }] =
    useDeleteRosterAssignmentMutation();
  const [updateEmployee, { isLoading: isUpdatingEmployee }] =
    useUpdateEmployeeMutation();

  const masterOptions = useEmployeeMasterOptions();

  const employees = empData?.employees || [];
  const matrixEmployees = matrixData?.employees || [];
  const matrixRosters = matrixData?.rosters || [];
  const matrixPagination = matrixData?.pagination || {
    total: matrixEmployees.length,
    page: matrixPage,
    limit: matrixPageSize,
    totalPages: 1,
  };
  const rosters = rosterData?.rosters || [];
  const attendanceRecords = attendanceData?.attendance || [];
  const attendancePagination = attendanceData?.pagination || {
    total: 0,
    page: attendancePage,
    limit: attendancePageSize,
    totalPages: 1,
  };
  const attendanceStats = attendanceData?.stats;
  const isLoading = isLoadingEmployees || isLoadingRosters;
  const isMatrixLoading = isLoadingMatrix;
  const loadError = employeesError || rostersError;
  const matrixLoadError = matrixError;
  const loadErrorMessage =
    loadError?.data?.message ||
    (loadError ? "Failed to load shift schedule data." : "");
  const matrixLoadErrorMessage =
    matrixLoadError?.data?.message ||
    (matrixLoadError ? "Failed to load shift schedule data." : "");
  const isUpdatingShift =
    isSavingRoster || isDeletingRoster || isUpdatingEmployee;

  const attendanceColumns = useMemo(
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
        key: "punchCount",
        header: "Punches",
        render: (item) => (
          <Badge variant={item.punchCount === 1 ? "gold" : "secondary"}>
            {item.punchCount}
          </Badge>
        ),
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
    ],
    [],
  );

  const rosterMap = buildRosterLookupMap(
    activeTab === ROSTER_TABS.MATRIX ? matrixRosters : rosters,
  );

  const deptSet = new Set();
  for (const department of masterOptions.departments || []) {
    const label = String(department?.label || "").trim();
    const name = label.includes(" - ") ? label.split(" - ").slice(1).join(" - ").trim() : label;
    if (name) deptSet.add(name);
  }
  const dynamicDepartments = Array.from(deptSet).sort((a, b) =>
    a.localeCompare(b),
  );

  const selectedDate = parseIsoDateLocal(selectedDateStr);
  const calendarCells = getMonthCalendarCells(cursorYear, cursorMonth);
  const monthDates = getMonthDates(cursorYear, cursorMonth);

  const selectedDateFormatted = selectedDate.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i);
  const daysInCursorMonth = new Date(cursorYear, cursorMonth + 1, 0).getDate();
  const selectedDayNumber =
    selectedDate.getFullYear() === cursorYear &&
    selectedDate.getMonth() === cursorMonth
      ? selectedDate.getDate()
      : Math.min(selectedDate.getDate(), daysInCursorMonth);

  const updateYearMonthDay = (nextYear, nextMonth, nextDay) => {
    const maxDay = new Date(nextYear, nextMonth + 1, 0).getDate();
    const clampedDay = Math.min(Math.max(1, nextDay), maxDay);
    setCursorYear(nextYear);
    setCursorMonth(nextMonth);
    setSelectedDateStr(
      toIsoDateString(new Date(nextYear, nextMonth, clampedDay)),
    );
  };

  const handleStepMonth = (dir) => {
    const next = new Date(cursorYear, cursorMonth + dir, 1);
    updateYearMonthDay(next.getFullYear(), next.getMonth(), selectedDayNumber);
  };

  const handleToday = () => {
    const now = new Date();
    setCursorYear(now.getFullYear());
    setCursorMonth(now.getMonth());
    setSelectedDateStr(toIsoDateString(now));
  };

  const getEmployeeModalValues = (emp, targetDateIso) => {
    const currentShift = getEmployeeShiftForDate(
      emp,
      parseIsoDateLocal(targetDateIso),
      rosterMap,
    );
    return {
      employeeId: emp.id,
      shiftKey: currentShift.key === "inactive" ? "general" : currentShift.key,
      shiftType: currentShift.shiftType || emp.shiftType || "F",
      shift1: emp.shift1 || "NA",
      note: currentShift.note || "",
    };
  };

  const populateModalFromEmployee = (emp, targetDateIso) => {
    if (!emp) return null;
    const values = getEmployeeModalValues(emp, targetDateIso);
    setModalEmployeeId(values.employeeId);
    setModalShiftKey(values.shiftKey);
    setModalShiftType(values.shiftType);
    setModalShift1(values.shift1);
    setModalNote(values.note);
    return values;
  };

  const openQuickShiftModal = (dateIso, preselectedEmp = null) => {
    setSelectedDateStr(dateIso);
    setModalStartDate(dateIso);
    setModalEndDate(dateIso);
    setAssignScope("dates");
    setModalError("");
    const targetEmp =
      (preselectedEmp &&
        (employees.find((e) => e.id === preselectedEmp.id) || preselectedEmp)) ||
      (employeeFilter !== "ALL" &&
        employees.find((e) => e.id === employeeFilter)) ||
      employees[0];
    const values = populateModalFromEmployee(targetEmp, dateIso);
    setModalInitialSnapshot(
      values
        ? {
            assignScope: "dates",
            startDate: dateIso,
            endDate: dateIso,
            ...values,
          }
        : null,
    );
    setShiftModalOpen(true);
  };

  const isShiftModalDirty =
    Boolean(shiftModalOpen && modalInitialSnapshot) &&
    JSON.stringify({
      assignScope,
      startDate: modalStartDate,
      endDate: modalEndDate,
      employeeId: modalEmployeeId,
      shiftKey: modalShiftKey,
      shiftType: modalShiftType,
      shift1: modalShift1,
      note: modalNote,
    }) !== JSON.stringify(modalInitialSnapshot);

  const handleCloseShiftModal = async () => {
    if (isUpdatingShift) return;
    if (!(await confirmDiscardChanges(isShiftModalDirty))) return;
    setShiftModalOpen(false);
  };

  const activeRosterEntry =
    rosterMap.get(`${modalEmployeeId}::${modalStartDate}`) || null;
  const activeOverride = activeRosterEntry?.isOverride
    ? activeRosterEntry
    : null;

  const handleSaveQuickShift = async (resolvedShift1) => {
    const emp = employees.find((item) => item.id === modalEmployeeId);
    if (!emp) return;

    setModalError("");

    try {
      if (assignScope === "dates") {
        const res = await saveRosterAssignment({
          employeeId: emp.id,
          startDate: modalStartDate,
          endDate: modalEndDate || modalStartDate,
          shiftKey: modalShiftKey,
          shiftType: modalShiftType,
          shift1: resolvedShift1,
          note: modalNote,
        }).unwrap();
        toast.success(
          res.message || `Updated shift for ${emp.name} on selected date(s).`,
        );
      } else {
        await updateEmployee({
          ...emp,
          shiftType: modalShiftType,
          shift1: modalShift1,
        }).unwrap();
        toast.success(`Updated default shift schedule for ${emp.name}.`);
      }
      setShiftModalOpen(false);
    } catch (err) {
      const msg = err?.data?.message || "Unable to update employee shift.";
      setModalError(msg);
      toast.error(msg);
    }
  };

  const handleResetOverride = async (rosterId) => {
    if (!rosterId) return;
    setModalError("");
    try {
      const res = await deleteRosterAssignment(rosterId).unwrap();
      setShiftModalOpen(false);
      toast.success(res.message || "Reverted to default employee schedule.");
    } catch (err) {
      const msg = err?.data?.message || "Unable to remove shift override.";
      if (shiftModalOpen) setModalError(msg);
      toast.error(msg);
    }
  };

  const handleRetryLoad = () => {
    refetchEmployees();
    if (activeTab === ROSTER_TABS.MATRIX) {
      refetchMatrix();
    } else {
      refetchRosters();
    }
  };

  const handleRetryAttendance = () => {
    refetchAttendance();
  };

  return (
    <div className="space-y-6">
      <DashboardAnalytics user={user} onNavigate={onNavigate} />

      {(canAccessAttendance || canAccessRoster) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Overview sections"
            className="flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-border bg-card p-1 shadow-xs sm:inline-flex sm:flex-nowrap sm:rounded-full"
          >
            {canAccessAttendance && (
              <button
                type="button"
                role="tab"
                aria-selected={dashboardTab === "attendance"}
                onClick={() => setDashboardTab("attendance")}
                className={
                  dashboardTab === "attendance"
                    ? "inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white shadow-xs"
                    : "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                }
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Attendance Overview
              </button>
            )}
            {canAccessRoster && (
              <button
                type="button"
                role="tab"
                aria-selected={dashboardTab === "shifts"}
                onClick={() => setDashboardTab("shifts")}
                className={
                  dashboardTab === "shifts"
                    ? "inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white shadow-xs"
                    : "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                }
              >
                <CalendarIcon className="h-3.5 w-3.5" />
                Shifts & Rosters
              </button>
            )}
          </div>

          {dashboardTab === "shifts" && canAccessRoster && onOpenEmployees && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenEmployees}
              className="rounded-full"
            >
              <Users className="h-3.5 w-3.5" />
              Manage Employees
            </Button>
          )}
        </div>
      )}

      {dashboardTab === "attendance" && canAccessAttendance ? (
        <section
          role="tabpanel"
          aria-label="Attendance overview"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-foreground">
                Attendance overview
              </h1>
              <p className="text-xs text-muted-foreground">
                Attendance recorded for the selected date.
              </p>
            </div>
            <label
              htmlFor="overview-attendance-date"
              className="flex w-full flex-col gap-1 text-xs font-medium text-muted-foreground sm:max-w-[190px]"
            >
              Attendance date
              <DatePicker
                id="overview-attendance-date"
                ariaLabel="Attendance date"
                align="right"
                value={attendanceDate}
                onChange={(nextDate) => {
                  if (nextDate) {
                    setAttendanceDate(nextDate);
                    setAttendancePage(1);
                  }
                }}
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                label: "Employees present",
                value: attendanceStats?.employeesPresent,
                icon: Users,
              },
              {
                label: "Total punches",
                value: attendanceStats?.totalPunches,
                icon: Clock3,
              },
              {
                label: "Single-punch employees",
                value: attendanceStats?.singlePunchEmployees,
                icon: CalendarDays,
              },
            ].map(({ label, value, icon: Icon }) => (
              <article
                key={label}
                aria-label={`${label}: ${
                  attendanceError
                    ? "Unavailable"
                    : isLoadingAttendance
                      ? "Loading"
                      : (value ?? "—")
                }`}
                className="rounded-xl border border-border bg-card p-4 shadow-xs"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    {label}
                  </p>
                  <Icon className="h-4 w-4 text-primary" />
                </div>
                <p className="mt-2 text-2xl font-bold text-foreground">
                  {attendanceError
                    ? "Unavailable"
                    : isLoadingAttendance
                      ? "Loading..."
                      : (value ?? "—")}
                </p>
              </article>
            ))}
          </div>

          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#f8fcfe] p-4 sm:px-6">
              <div>
                <h2 className="font-semibold text-foreground">
                  Employees with attendance
                </h2>
                <p className="text-xs text-muted-foreground">
                  Only employees with recorded punches for this date are listed.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <label htmlFor="overview-attendance-search" className="sr-only">
                  Search attendance
                </label>
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="overview-attendance-search"
                  type="search"
                  value={attendanceSearchInput}
                  onChange={(event) => {
                    setAttendanceSearchInput(event.target.value);
                    setAttendancePage(1);
                  }}
                  placeholder="Search name, code, card..."
                  className="pl-9"
                />
              </div>
            </div>
            <DataTable
              columns={attendanceColumns}
              rows={attendanceRecords}
              getRowKey={(row) => row.employeeId}
              page={attendancePage}
              pageSize={attendancePageSize}
              isLoading={isLoadingAttendance}
              loadingText="Loading attendance from the server..."
              errorMessage={
                attendanceError?.data?.message ||
                (attendanceError ? "Unable to load attendance data." : "")
              }
              onRetry={handleRetryAttendance}
              emptyText="No attendance records for this date."
            />
            <DataTablePagination
              page={attendancePage}
              pageSize={attendancePageSize}
              total={attendancePagination.total || 0}
              totalPages={attendancePagination.totalPages || 1}
              onPageChange={setAttendancePage}
              onPageSizeChange={(nextSize) => {
                setAttendancePageSize(nextSize);
                setAttendancePage(1);
              }}
              selectId="overview-attendance-page-size"
              itemLabel="employees"
            />
          </section>
        </section>
      ) : dashboardTab === "shifts" && canAccessRoster ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-border bg-card p-1 shadow-xs sm:inline-flex sm:flex-nowrap sm:rounded-full">
              <button
                type="button"
                onClick={() => setActiveTab(ROSTER_TABS.CALENDAR)}
                className={
                  activeTab === ROSTER_TABS.CALENDAR
                    ? "inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white shadow-xs"
                    : "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                }
              >
                <CalendarIcon className="h-3.5 w-3.5" />
                Shift Calendar
              </button>
              <button
                type="button"
                onClick={() => setActiveTab(ROSTER_TABS.MATRIX)}
                className={
                  activeTab === ROSTER_TABS.MATRIX
                    ? "inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white shadow-xs"
                    : "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                }
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Monthly Matrix
              </button>
            </div>
          </div>

          {activeTab === ROSTER_TABS.CALENDAR ? (
            <ShiftCalendarGrid
              todayStr={todayStr}
              selectedDateStr={selectedDateStr}
              selectedDateFormatted={selectedDateFormatted}
              cursorYear={cursorYear}
              cursorMonth={cursorMonth}
              monthNames={MONTH_NAMES}
              yearOptions={yearOptions}
              daysInCursorMonth={daysInCursorMonth}
              selectedDayNumber={selectedDayNumber}
              calendarCells={calendarCells}
              employees={employees}
              rosters={rosters}
              dynamicDepartments={dynamicDepartments}
              departmentFilter={departmentFilter}
              employeeFilter={employeeFilter}
              isLoading={isLoading}
              errorMessage={loadErrorMessage}
              onRetry={handleRetryLoad}
              onStepMonth={handleStepMonth}
              onUpdateYearMonthDay={updateYearMonthDay}
              onToday={handleToday}
              onDepartmentChange={(val) => {
                setDepartmentFilter(val);
                setEmployeeFilter("ALL");
                setMatrixPage(1);
              }}
              onEmployeeChange={(val) => {
                setEmployeeFilter(val);
                setMatrixPage(1);
              }}
              onSelectCell={(date, iso) => {
                setSelectedDateStr(iso);
                setCursorYear(date.getFullYear());
                setCursorMonth(date.getMonth());
              }}
              onOpenQuickShiftModal={openQuickShiftModal}
              onResetOverride={handleResetOverride}
            />
          ) : (
            <MonthlyShiftMatrix
              cursorYear={cursorYear}
              cursorMonth={cursorMonth}
              monthNames={MONTH_NAMES}
              yearOptions={yearOptions}
              monthDates={monthDates}
              employees={matrixEmployees}
              pagination={matrixPagination}
              page={matrixPage}
              pageSize={matrixPageSize}
              searchQuery={matrixSearchInput}
              rosterMap={rosterMap}
              isLoading={isMatrixLoading}
              errorMessage={matrixLoadErrorMessage}
              onRetry={handleRetryLoad}
              onSearchChange={(val) => {
                setMatrixSearchInput(val);
                setMatrixPage(1);
              }}
              onPageChange={setMatrixPage}
              onPageSizeChange={(nextLimit) => {
                setMatrixPageSize(nextLimit);
                setMatrixPage(1);
              }}
              onYearChange={(y) => {
                setMatrixPage(1);
                updateYearMonthDay(y, cursorMonth, selectedDayNumber);
              }}
              onMonthChange={(m) => {
                setMatrixPage(1);
                updateYearMonthDay(cursorYear, m, selectedDayNumber);
              }}
              onOpenQuickShiftModal={openQuickShiftModal}
            />
          )}
        </>
      ) : null}

      <QuickShiftModal
        open={shiftModalOpen}
        employees={employees}
        shiftTypeOptions={masterOptions.shiftTypes}
        shift1Options={masterOptions.shifts}
        assignScope={assignScope}
        modalEmployeeId={modalEmployeeId}
        modalStartDate={modalStartDate}
        modalEndDate={modalEndDate}
        modalShiftKey={modalShiftKey}
        modalShiftType={modalShiftType}
        modalShift1={modalShift1}
        modalNote={modalNote}
        activeOverride={activeOverride}
        isUpdating={isUpdatingShift}
        modalError={modalError}
        onClearModalError={() => setModalError("")}
        onChangeScope={setAssignScope}
        onChangeEmployee={(empId) => {
          const emp = employees.find((e) => e.id === empId);
          populateModalFromEmployee(emp, modalStartDate);
        }}
        onChangeStartDate={(v) => {
          setModalStartDate(v);
          if (modalEndDate < v) setModalEndDate(v);
        }}
        onChangeEndDate={setModalEndDate}
        onChangeShiftKey={setModalShiftKey}
        onChangeShiftType={setModalShiftType}
        onChangeShift1={setModalShift1}
        onChangeNote={setModalNote}
        onResetOverride={handleResetOverride}
        onSubmit={handleSaveQuickShift}
        onClose={handleCloseShiftModal}
      />
    </div>
  );
}
