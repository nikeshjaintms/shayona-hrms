import { Plus, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SHIFT_META, getRosterEntryShift } from './shiftCalendarUtils';

const ROSTER_GROUPS_ORDER = [
  'morning',
  'general',
  'afternoon',
  'night',
  'fixed',
  'half',
  'off',
  'inactive',
];

export function SelectedDayRosterPanel({
  selectedDateStr,
  selectedDateFormatted,
  dayRosters = [],
  employees = [],
  onOpenQuickShiftModal,
  onResetOverride,
}) {
  const employeeById = new Map(employees.map((emp) => [String(emp.id), emp]));
  const groups = {};
  for (const key of ROSTER_GROUPS_ORDER) groups[key] = [];

  for (const entry of dayRosters) {
    const shift = getRosterEntryShift(entry);
    if (!shift) continue;
    const emp = employeeById.get(String(entry.employeeId)) || {
      id: entry.employeeId,
      employeeCode: entry.employeeCode || '',
      name: entry.employeeName || `Employee #${entry.employeeId}`,
      departmentName: entry.departmentName || '',
    };
    groups[shift.key]?.push({ employee: emp, entry, shift });
  }

  const totalRecorded = ROSTER_GROUPS_ORDER.reduce(
    (sum, key) => sum + (groups[key]?.length || 0),
    0
  );

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <span className="text-[11px] font-bold tracking-wider text-secondary uppercase">
            Selected Day Roster
          </span>
          <h3 className="text-base font-bold text-foreground">
            {selectedDateFormatted}
          </h3>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onOpenQuickShiftModal(selectedDateStr)}
          className="rounded-full text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          Assign / Change Shift
        </Button>
      </div>

      {totalRecorded === 0 ? (
        <p className="py-4 text-center text-xs text-muted-foreground">
          No shift records for this date.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {ROSTER_GROUPS_ORDER.filter((key) => groups[key]?.length > 0).map(
            (key) => {
              const meta = SHIFT_META[key];
              const items = groups[key];
              return (
                <div
                  key={key}
                  className="rounded-xl border border-border bg-[#f9fcfe] p-3"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${meta.dotClass}`}
                      />
                      {meta.label}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {meta.time} · {items.length}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {items.map(({ employee, entry, shift }) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-card px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 truncate text-xs font-semibold text-foreground">
                            <span className="truncate">{employee.name}</span>
                            {shift.isOverride && (
                              <Badge
                                variant="default"
                                className="px-1.5 py-0 text-[9px]"
                              >
                                Custom
                              </Badge>
                            )}
                          </div>
                          <div className="truncate text-[11px] text-muted-foreground">
                            {employee.employeeCode}
                            {employee.departmentName
                              ? ` · ${employee.departmentName}`
                              : ''}
                            {shift.note ? ` · ${shift.note}` : ''}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {shift.isOverride && shift.rosterId && (
                            <button
                              type="button"
                              title="Reset to default schedule"
                              onClick={() => onResetOverride(shift.rosterId)}
                              className="cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-brand-magenta"
                            >
                              <RotateCcw className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onOpenQuickShiftModal(selectedDateStr, employee)
                            }
                            className="cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-accent"
                          >
                            Change
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            }
          )}
        </div>
      )}
    </div>
  );
}
