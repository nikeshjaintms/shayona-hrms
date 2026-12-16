import { useState } from 'react';
import { Calendar as CalendarIcon, LayoutGrid, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ROSTER_TABS } from '@/constants/appConstants';
import {
  useGetEmployeesQuery,
  useUpdateEmployeeMutation,
} from '@/features/employees/employeeApi';
import { useEmployeeMasterOptions } from '@/features/employees/employeeOptions';
import { confirmDiscardChanges } from '@/utils/confirmUnsavedChanges';
import { useDebouncedValue } from '@/utils/useDebouncedValue';
import { MonthlyShiftMatrix } from './MonthlyShiftMatrix';
import { QuickShiftModal } from './QuickShiftModal';
import { ShiftCalendarGrid } from './ShiftCalendarGrid';
import {
  useDeleteRosterAssignmentMutation,
  useGetRostersQuery,
  useSaveRosterAssignmentMutation,
} from './rosterApi';
import {
  MONTH_NAMES,
  buildRosterLookupMap,
  getEmployeeShiftForDate,
  getMonthCalendarCells,
  getMonthDates,
  parseIsoDateLocal,
  toIsoDateString,
} from './shiftCalendarUtils';

export function ShiftDashboardPage({ onOpenEmployees }) {
  const [todayStr] = useState(() => toIsoDateString(new Date()));
  const [activeTab, setActiveTab] = useState(ROSTER_TABS.CALENDAR);
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);
  const [cursorYear, setCursorYear] = useState(() => new Date().getFullYear());
  const [cursorMonth, setCursorMonth] = useState(() => new Date().getMonth());
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [employeeFilter, setEmployeeFilter] = useState('ALL');
  const [matrixSearchInput, setMatrixSearchInput] = useState('');
  const debouncedMatrixSearch = useDebouncedValue(matrixSearchInput, 300);
  const [matrixPage, setMatrixPage] = useState(1);
  const [matrixPageSize, setMatrixPageSize] = useState(10);

  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [modalInitialSnapshot, setModalInitialSnapshot] = useState(null);
  const [assignScope, setAssignScope] = useState('dates');
  const [modalEmployeeId, setModalEmployeeId] = useState('');
  const [modalStartDate, setModalStartDate] = useState(todayStr);
  const [modalEndDate, setModalEndDate] = useState(todayStr);
  const [modalShiftKey, setModalShiftKey] = useState('general');
  const [modalShiftType, setModalShiftType] = useState('F');
  const [modalShift1, setModalShift1] = useState('NA');
  const [modalNote, setModalNote] = useState('');
  const [modalError, setModalError] = useState('');

  const {
    data: empData,
    isFetching: isLoadingEmployees,
    error: employeesError,
    refetch: refetchEmployees,
  } = useGetEmployeesQuery('');

  const {
    data: matrixEmpData,
    isFetching: isLoadingMatrixEmployees,
    error: matrixEmployeesError,
    refetch: refetchMatrixEmployees,
  } = useGetEmployeesQuery(
    {
      search: debouncedMatrixSearch,
      department: departmentFilter,
      employeeId: employeeFilter,
      page: matrixPage,
      limit: matrixPageSize,
    },
    { skip: activeTab !== ROSTER_TABS.MATRIX }
  );

  const {
    data: rosterData,
    isFetching: isLoadingRosters,
    error: rostersError,
    refetch: refetchRosters,
  } = useGetRostersQuery({ year: cursorYear, month: cursorMonth + 1 });

  const [saveRosterAssignment, { isLoading: isSavingRoster }] =
    useSaveRosterAssignmentMutation();
  const [deleteRosterAssignment, { isLoading: isDeletingRoster }] =
    useDeleteRosterAssignmentMutation();
  const [updateEmployee, { isLoading: isUpdatingEmployee }] =
    useUpdateEmployeeMutation();

  const masterOptions = useEmployeeMasterOptions();

  const employees = empData?.employees || [];
  const matrixEmployees = matrixEmpData?.employees || [];
  const matrixPagination = matrixEmpData?.pagination || {
    total: matrixEmployees.length,
    page: matrixPage,
    limit: matrixPageSize,
    totalPages: 1,
  };
  const rosters = rosterData?.rosters || [];
  const isLoading = isLoadingEmployees || isLoadingRosters;
  const isMatrixLoading = isLoadingMatrixEmployees || isLoadingRosters;
  const loadError = employeesError || rostersError;
  const matrixLoadError = matrixEmployeesError || rostersError;
  const loadErrorMessage =
    loadError?.data?.message ||
    (loadError ? 'Failed to load shift schedule data.' : '');
  const matrixLoadErrorMessage =
    matrixLoadError?.data?.message ||
    (matrixLoadError ? 'Failed to load shift schedule data.' : '');
  const isUpdatingShift =
    isSavingRoster || isDeletingRoster || isUpdatingEmployee;

  const rosterMap = buildRosterLookupMap(rosters);

  const deptSet = new Set(
    (masterOptions.departments || []).map((d) => d.label)
  );
  for (const emp of employees) {
    if (emp.departmentName) deptSet.add(emp.departmentName);
  }
  const dynamicDepartments = Array.from(deptSet).sort((a, b) =>
    a.localeCompare(b)
  );

  const selectedDate = parseIsoDateLocal(selectedDateStr);
  const calendarCells = getMonthCalendarCells(cursorYear, cursorMonth);
  const monthDates = getMonthDates(cursorYear, cursorMonth);
  const filteredEmployees = employees.filter((emp) => {
    if (departmentFilter !== 'ALL' && emp.departmentName !== departmentFilter) {
      return false;
    }
    if (employeeFilter !== 'ALL' && emp.id !== employeeFilter) {
      return false;
    }
    return true;
  });

  const selectedDateFormatted = selectedDate.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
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
    setSelectedDateStr(toIsoDateString(new Date(nextYear, nextMonth, clampedDay)));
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
      rosterMap
    );
    return {
      employeeId: emp.id,
      shiftKey: currentShift.key === 'inactive' ? 'general' : currentShift.key,
      shiftType: currentShift.shiftType || emp.shiftType || 'F',
      shift1: emp.shift1 || 'NA',
      note: currentShift.note || '',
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
    setAssignScope('dates');
    setModalError('');
    const targetEmp = preselectedEmp || filteredEmployees[0] || employees[0];
    const values = populateModalFromEmployee(targetEmp, dateIso);
    setModalInitialSnapshot(
      values
        ? {
            assignScope: 'dates',
            startDate: dateIso,
            endDate: dateIso,
            ...values,
          }
        : null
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

  const handleCloseShiftModal = () => {
    if (isUpdatingShift) return;
    if (!confirmDiscardChanges(isShiftModalDirty)) return;
    setShiftModalOpen(false);
  };

  const activeOverride =
    rosterMap.get(`${modalEmployeeId}::${modalStartDate}`) || null;

  const handleSaveQuickShift = async (resolvedShift1) => {
    const emp = employees.find((item) => item.id === modalEmployeeId);
    if (!emp) return;

    setModalError('');

    try {
      if (assignScope === 'dates') {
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
          res.message || `Updated shift for ${emp.name} on selected date(s).`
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
      const msg = err?.data?.message || 'Unable to update employee shift.';
      setModalError(msg);
      toast.error(msg);
    }
  };

  const handleResetOverride = async (rosterId) => {
    if (!rosterId) return;
    setModalError('');
    try {
      const res = await deleteRosterAssignment(rosterId).unwrap();
      setShiftModalOpen(false);
      toast.success(res.message || 'Reverted to default employee schedule.');
    } catch (err) {
      const msg = err?.data?.message || 'Unable to remove shift override.';
      if (shiftModalOpen) setModalError(msg);
      toast.error(msg);
    }
  };

  const handleRetryLoad = () => {
    refetchEmployees();
    if (activeTab === ROSTER_TABS.MATRIX) {
      refetchMatrixEmployees();
    }
    refetchRosters();
  };

  return (
    <div className="space-y-4">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-border bg-card p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab(ROSTER_TABS.CALENDAR)}
            className={
              activeTab === ROSTER_TABS.CALENDAR
                ? 'inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white shadow-xs'
                : 'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground'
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
                ? 'inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white shadow-xs'
                : 'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground'
            }
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Monthly Matrix
          </button>
        </div>

        {onOpenEmployees && (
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

      {activeTab === ROSTER_TABS.CALENDAR ? (
        <ShiftCalendarGrid
          todayStr={todayStr}
          selectedDateStr={selectedDateStr}
          selectedDate={selectedDate}
          selectedDateFormatted={selectedDateFormatted}
          cursorYear={cursorYear}
          cursorMonth={cursorMonth}
          monthNames={MONTH_NAMES}
          yearOptions={yearOptions}
          daysInCursorMonth={daysInCursorMonth}
          selectedDayNumber={selectedDayNumber}
          calendarCells={calendarCells}
          employees={employees}
          filteredEmployees={filteredEmployees}
          rosterMap={rosterMap}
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
            setEmployeeFilter('ALL');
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
        onClearModalError={() => setModalError('')}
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
