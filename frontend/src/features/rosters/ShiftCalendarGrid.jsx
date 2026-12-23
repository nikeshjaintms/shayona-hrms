import { memo } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SelectedDayRosterPanel } from './SelectedDayRosterPanel';
import {
  getRosterEntryShift,
  groupRostersByDate,
  toIsoDateString,
} from './shiftCalendarUtils';

const WEEKDAY_HEADERS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function getShortFirstName(fullName) {
  const first = String(fullName || '').trim().split(/\s+/)[0] || 'EMP';
  return first.length > 10 ? `${first.slice(0, 9)}…` : first;
}

const CalendarDayCell = memo(function CalendarDayCell({
  date,
  iso,
  inMonth,
  isToday,
  isSelected,
  dayRosters,
  onSelectCell,
  onOpenQuickShiftModal,
}) {
  const entries = dayRosters
    .map((entry) => ({
      entry,
      shift: getRosterEntryShift(entry),
    }))
    .filter((item) => item.shift);
  const visibleEntries = entries.slice(0, 3);
  const extraCount = entries.length - visibleEntries.length;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Select roster date ${iso}`}
      onClick={() => onSelectCell(date, iso)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectCell(date, iso);
        }
      }}
      className={[
        'group flex min-h-[116px] cursor-pointer flex-col rounded-xl border p-2 transition-all',
        !inMonth
          ? 'border-border/60 bg-muted/25 opacity-55'
          : 'border-border bg-card hover:border-primary/40',
        isSelected ? 'border-primary bg-[#f5fbff] ring-2 ring-primary/20' : '',
      ].join(' ')}
    >
      <div className="mb-1.5 flex items-center justify-between">
        <span
          className={
            isToday
              ? 'inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-white'
              : 'px-1 text-xs font-semibold text-foreground'
          }
        >
          {date.getDate()}
        </span>

        <button
          type="button"
          aria-label={`Assign or edit shift for ${iso}`}
          title="Assign / edit employee shift"
          onClick={(e) => {
            e.stopPropagation();
            onOpenQuickShiftModal(iso);
          }}
          className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100 hover:bg-accent hover:text-primary"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-1">
        {visibleEntries.map(({ entry, shift }) => {
          const empName = entry.employeeName || entry.employeeCode || `Emp #${entry.employeeId}`;
          return (
            <div
              key={entry.id}
              title={`${empName}${entry.departmentName ? ` (${entry.departmentName})` : ''} — ${shift.label}${shift.isOverride ? ' [Custom]' : ''}`}
              className={`flex items-center justify-between gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${shift.badgeClass}`}
            >
              <span className="truncate">
                {getShortFirstName(empName)}
                {shift.isOverride ? ' *' : ''}
              </span>
              <span className="shrink-0 font-bold">{shift.shortLabel}</span>
            </div>
          );
        })}
        {extraCount > 0 && (
          <span className="px-1 text-[10px] font-semibold text-primary">
            +{extraCount} more
          </span>
        )}
      </div>
    </div>
  );
});

export function ShiftCalendarGrid({
  todayStr,
  selectedDateStr,
  selectedDateFormatted,
  cursorYear,
  cursorMonth,
  monthNames,
  yearOptions,
  daysInCursorMonth,
  selectedDayNumber,
  calendarCells,
  employees,
  rosters = [],
  dynamicDepartments,
  departmentFilter,
  employeeFilter,
  isLoading,
  errorMessage,
  onRetry,
  onStepMonth,
  onUpdateYearMonthDay,
  onToday,
  onDepartmentChange,
  onEmployeeChange,
  onSelectCell,
  onOpenQuickShiftModal,
  onResetOverride,
}) {
  const rostersByDate = groupRostersByDate(rosters);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-1 shadow-xs">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => onStepMonth(-1)}
              className="cursor-pointer rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <select
              aria-label="Select Day"
              value={selectedDayNumber}
              onChange={(e) =>
                onUpdateYearMonthDay(cursorYear, cursorMonth, Number(e.target.value))
              }
              className="cursor-pointer rounded-full px-1.5 py-0.5 text-xs font-bold text-foreground hover:bg-muted focus:outline-none"
            >
              {Array.from({ length: daysInCursorMonth }, (_, i) => i + 1).map(
                (dayNum) => (
                  <option key={dayNum} value={dayNum}>
                    {String(dayNum).padStart(2, '0')}
                  </option>
                )
              )}
            </select>

            <span className="text-xs text-muted-foreground">/</span>

            <select
              aria-label="Select Month"
              value={cursorMonth}
              onChange={(e) =>
                onUpdateYearMonthDay(cursorYear, Number(e.target.value), selectedDayNumber)
              }
              className="cursor-pointer rounded-full px-1.5 py-0.5 text-xs font-bold text-foreground hover:bg-muted focus:outline-none"
            >
              {monthNames.map((mName, idx) => (
                <option key={mName} value={idx}>
                  {mName}
                </option>
              ))}
            </select>

            <span className="text-xs text-muted-foreground">/</span>

            <select
              aria-label="Select Year"
              value={cursorYear}
              onChange={(e) =>
                onUpdateYearMonthDay(Number(e.target.value), cursorMonth, selectedDayNumber)
              }
              className="cursor-pointer rounded-full px-1.5 py-0.5 text-xs font-bold text-foreground hover:bg-muted focus:outline-none"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              aria-label="Next month"
              onClick={() => onStepMonth(1)}
              className="cursor-pointer rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToday}
            className="h-8 rounded-full px-3.5 text-xs font-semibold"
          >
            Today
          </Button>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 shadow-xs sm:flex-initial">
            <span className="text-xs font-medium text-muted-foreground">Dept:</span>
            <select
              aria-label="Filter by Department"
              value={departmentFilter}
              onChange={(e) => onDepartmentChange(e.target.value)}
              className="cursor-pointer bg-transparent text-xs font-semibold text-foreground focus:outline-none"
            >
              <option value="ALL">All Departments</option>
              {dynamicDepartments.map((deptName) => (
                <option key={deptName} value={deptName}>
                  {deptName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 shadow-xs sm:flex-initial">
            <span className="shrink-0 text-xs font-medium text-muted-foreground">Employee:</span>
            <select
              aria-label="Filter by Employee"
              value={employeeFilter}
              onChange={(e) => onEmployeeChange(e.target.value)}
              className="w-full min-w-0 cursor-pointer truncate bg-transparent text-xs font-semibold text-foreground focus:outline-none sm:max-w-[170px]"
            >
              <option value="ALL">All Employees</option>
              {employees
                .filter(
                  (emp) =>
                    departmentFilter === 'ALL' ||
                    emp.departmentName === departmentFilter
                )
                .map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.employeeCode} - {emp.name}
                  </option>
                ))}
            </select>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card p-3 shadow-xs sm:p-4">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span>Loading shift calendar...</span>
          </div>
        ) : errorMessage ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-brand-magenta">
            <div className="flex items-center gap-2 font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            {onRetry && (
              <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                Try again
              </Button>
            )}
          </div>
        ) : (
          <div className="min-w-[780px]">
            <div className="mb-2 grid grid-cols-7 gap-2.5 text-center text-xs font-semibold text-muted-foreground">
              {WEEKDAY_HEADERS.map((day) => (
                <div key={day} className="py-1.5">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2.5">
              {calendarCells.map(({ date, inMonth }) => {
                const iso = toIsoDateString(date);
                return (
                  <CalendarDayCell
                    key={iso}
                    date={date}
                    iso={iso}
                    inMonth={inMonth}
                    isToday={iso === todayStr}
                    isSelected={iso === selectedDateStr}
                    dayRosters={rostersByDate.get(iso) || []}
                    onSelectCell={onSelectCell}
                    onOpenQuickShiftModal={onOpenQuickShiftModal}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      <SelectedDayRosterPanel
        selectedDateStr={selectedDateStr}
        selectedDateFormatted={selectedDateFormatted}
        dayRosters={rostersByDate.get(selectedDateStr) || []}
        employees={employees}
        onOpenQuickShiftModal={onOpenQuickShiftModal}
        onResetOverride={onResetOverride}
      />
    </div>
  );
}
