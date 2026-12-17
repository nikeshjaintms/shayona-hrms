import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { DataTable, DataTablePagination } from '@/components/ui/table';
import {
  SHIFT_META,
  getRecordedShiftForDate,
  toIsoDateString,
} from './shiftCalendarUtils';

const LEGEND_KEYS = [
  'morning',
  'general',
  'afternoon',
  'night',
  'fixed',
  'half',
  'off',
];

export function MonthlyShiftMatrix({
  cursorYear,
  cursorMonth,
  monthNames,
  yearOptions,
  monthDates,
  employees = [],
  pagination = { total: 0, page: 1, limit: 10, totalPages: 1 },
  page = 1,
  pageSize = 10,
  searchQuery = '',
  rosterMap,
  isLoading,
  errorMessage,
  onRetry,
  onSearchChange,
  onPageChange,
  onPageSizeChange,
  onYearChange,
  onMonthChange,
  onOpenQuickShiftModal,
}) {
  const monthYearLabel = `${monthNames[cursorMonth]} ${cursorYear}`;

  const columns = [
    {
      key: 'employee',
      header: 'EMPLOYEE',
      headerClassName:
        'sticky left-0 z-10 min-w-[180px] border-r border-border bg-[#f8fcfe] px-3 py-2.5',
      cellClassName:
        'sticky left-0 z-10 border-r border-border bg-card px-3 py-2.5',
      render: (emp) => (
        <>
          <div className="font-semibold text-foreground">{emp.name}</div>
          <div className="text-[11px] text-muted-foreground">
            {emp.departmentName}
          </div>
        </>
      ),
    },
    {
      key: 'card',
      header: 'CARD NO.',
      headerClassName: 'min-w-[95px] border-r border-border px-3 py-2.5',
      cellClassName:
        'border-r border-border px-3 py-2.5 font-mono text-[11px] text-muted-foreground',
      render: (emp) => emp.swipeCardNo || emp.employeeCode,
    },
    ...monthDates.map((date) => ({
      key: `day-${date.getDate()}`,
      header: date.getDate(),
      headerClassName: 'min-w-[38px] px-1.5 py-2.5 text-center',
      cellClassName: 'px-1 py-2 text-center',
      render: (emp) => {
        const iso = toIsoDateString(date);
        const shift = getRecordedShiftForDate(emp.id, date, rosterMap);
        if (!shift) {
          return (
            <button
              type="button"
              onClick={() => onOpenQuickShiftModal(iso, emp)}
              aria-label={`Assign ${emp.name} shift on ${iso}`}
              title={`${emp.name} (${date.toLocaleDateString('en-IN')}): No shift assigned — click to assign`}
              className="inline-flex h-6 min-w-6 cursor-pointer items-center justify-center rounded-md border border-dashed border-border/70 px-1 text-[10px] font-medium text-muted-foreground/60 hover:border-primary/40 hover:text-primary"
            >
              —
            </button>
          );
        }
        return (
          <button
            type="button"
            onClick={() => onOpenQuickShiftModal(iso, emp)}
            aria-label={`Edit ${emp.name} shift on ${iso}: ${shift.label}`}
            title={`${emp.name} (${date.toLocaleDateString('en-IN')}): ${shift.label}${shift.isOverride ? ' [Custom]' : ''} — click to edit`}
            className={`inline-flex h-6 min-w-6 cursor-pointer items-center justify-center rounded-md border px-1 text-[10px] font-bold ${shift.badgeClass} ${
              shift.isOverride ? 'ring-1 ring-primary' : ''
            }`}
          >
            {shift.code}
          </button>
        );
      },
    })),
  ];

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            aria-label="Select Year"
            value={cursorYear}
            onChange={(e) => onYearChange(Number(e.target.value))}
            className="h-9 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-xs focus:outline-none focus:border-primary"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            aria-label="Select Month"
            value={cursorMonth}
            onChange={(e) => onMonthChange(Number(e.target.value))}
            className="h-9 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-xs focus:outline-none focus:border-primary"
          >
            {monthNames.map((mName, idx) => (
              <option key={mName} value={idx}>
                {mName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {LEGEND_KEYS.map((key) => {
            const meta = SHIFT_META[key];
            return (
              <span
                key={key}
                className="inline-flex items-center gap-1.5 text-muted-foreground"
              >
                <span
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-md border px-1 text-[10px] font-bold ${meta.badgeClass}`}
                >
                  {meta.code}
                </span>
                <span>{meta.label}</span>
              </span>
            );
          })}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-sm font-bold text-foreground">
              Monthly Shift Matrix ({monthYearLabel})
            </h3>

            <div className="relative">
              <label htmlFor="matrix-search-input" className="sr-only">
                Search matrix employees
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="matrix-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder="Search..."
                className="h-8 w-48 rounded-full bg-[#f8fcfe] pl-8 text-xs sm:w-56"
              />
            </div>
          </div>

          <span className="rounded-full bg-foreground px-3 py-1 text-xs font-semibold text-white">
            {pagination.total || 0} records
          </span>
        </div>

        <DataTable
          columns={columns}
          rows={employees}
          page={page}
          pageSize={pageSize}
          isLoading={isLoading}
          loadingText="Loading matrix..."
          errorMessage={errorMessage}
          onRetry={onRetry}
          emptyText={`No shift roster records found for ${monthYearLabel}.`}
          tableClassName="text-xs"
          headerRowClassName="bg-[#f8fcfe] text-[11px]"
        />

        <DataTablePagination
          page={page}
          pageSize={pageSize}
          total={pagination.total || 0}
          totalPages={pagination.totalPages || 1}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          selectId="matrix-page-size"
        />
      </div>
    </div>
  );
}
