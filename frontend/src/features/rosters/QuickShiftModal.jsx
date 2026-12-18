import { RotateCcw } from 'lucide-react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';

const ASSIGNABLE_SHIFT_OPTIONS = [
  { key: 'morning', label: 'Morning (06:00 - 14:00)', shift1: 'Morning (06:00 - 14:00)' },
  { key: 'general', label: 'General (09:00 - 18:00)', shift1: 'General (09:00 - 18:00)' },
  { key: 'afternoon', label: 'Afternoon (14:00 - 22:00)', shift1: 'Afternoon (14:00 - 22:00)' },
  { key: 'night', label: 'Night (22:00 - 06:00)', shift1: 'Night (22:00 - 06:00)' },
  { key: 'fixed', label: 'Fixed Shift (Standard)', shift1: 'NA' },
  { key: 'half', label: 'Half Day', shift1: 'General (09:00 - 18:00)' },
  { key: 'off', label: 'Weekly Off / Leave', shift1: 'NA' },
];

export function QuickShiftModal({
  open,
  employees,
  shiftTypeOptions = [],
  shift1Options = [],
  assignScope,
  modalEmployeeId,
  modalStartDate,
  modalEndDate,
  modalShiftKey,
  modalShiftType,
  modalShift1,
  modalNote,
  activeOverride,
  isUpdating,
  modalError,
  onClearModalError,
  onChangeScope,
  onChangeEmployee,
  onChangeStartDate,
  onChangeEndDate,
  onChangeShiftKey,
  onChangeShiftType,
  onChangeShift1,
  onChangeNote,
  onResetOverride,
  onSubmit,
  onClose,
}) {
  const handleFormSubmit = (e) => {
    e.preventDefault();
    const chosen = ASSIGNABLE_SHIFT_OPTIONS.find(
      (opt) => opt.key === modalShiftKey
    );
    onSubmit(chosen?.shift1 || modalShift1);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign / Update Shift"
      subtitle="Save a date-specific shift override or update default schedule"
      titleId="quick-shift-title"
      maxWidthClass="max-w-md"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div>
            {assignScope === 'dates' && activeOverride && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUpdating}
                onClick={() => onResetOverride(activeOverride.id)}
                className="border-brand-magenta/30 text-brand-magenta hover:bg-brand-magenta/10"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to Default
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="quick-shift-form"
              size="sm"
              disabled={isUpdating}
            >
              {isUpdating ? 'Saving...' : 'Save Shift'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="quick-shift-form" onSubmit={handleFormSubmit} className="space-y-4 p-5">
        {modalError && (
          <AlertBanner
            type="error"
            message={modalError}
            onDismiss={onClearModalError}
            className="text-xs"
          />
        )}

        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-[#f4f9fc] p-1">
          <button
            type="button"
            onClick={() => onChangeScope('dates')}
            className={
              assignScope === 'dates'
                ? 'cursor-pointer rounded-lg bg-card py-1.5 text-xs font-semibold text-primary shadow-xs'
                : 'cursor-pointer rounded-lg py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground'
            }
          >
            Specific Date(s)
          </button>
          <button
            type="button"
            onClick={() => onChangeScope('default')}
            className={
              assignScope === 'default'
                ? 'cursor-pointer rounded-lg bg-card py-1.5 text-xs font-semibold text-primary shadow-xs'
                : 'cursor-pointer rounded-lg py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground'
            }
          >
            Default Schedule
          </button>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="modal-emp" className="text-sm font-medium text-foreground">
            Employee
          </label>
          <select
            id="modal-emp"
            value={modalEmployeeId}
            onChange={(e) => onChangeEmployee(e.target.value)}
            className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:border-primary"
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.employeeCode} · {emp.name} ({emp.departmentName})
              </option>
            ))}
          </select>
        </div>

        {assignScope === 'dates' ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="modal-start-date"
                  className="text-sm font-medium text-foreground"
                >
                  From Date
                </label>
                <DatePicker
                  id="modal-start-date"
                  ariaLabel="From Date"
                  value={modalStartDate}
                  onChange={onChangeStartDate}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="modal-end-date"
                  className="text-sm font-medium text-foreground"
                >
                  To Date
                </label>
                <DatePicker
                  id="modal-end-date"
                  ariaLabel="To Date"
                  align="right"
                  min={modalStartDate}
                  value={modalEndDate}
                  onChange={onChangeEndDate}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="modal-shift-key"
                className="text-sm font-medium text-foreground"
              >
                Shift for Selected Date(s)
              </label>
              <select
                id="modal-shift-key"
                value={modalShiftKey}
                onChange={(e) => onChangeShiftKey(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:border-primary"
              >
                {ASSIGNABLE_SHIFT_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="modal-note" className="text-sm font-medium text-foreground">
                Note (Optional)
              </label>
              <Input
                id="modal-note"
                value={modalNote}
                onChange={(e) => onChangeNote(e.target.value)}
                placeholder="e.g. Shift swap / special duty"
                className="h-10"
              />
            </div>
          </>
        ) : (
          <>
            <div className="space-y-1.5">
              <label
                htmlFor="modal-shift-type"
                className="text-sm font-medium text-foreground"
              >
                Default Shift Type
              </label>
              <select
                id="modal-shift-type"
                value={modalShiftType}
                onChange={(e) => onChangeShiftType(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:border-primary"
              >
                {shiftTypeOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="modal-shift1"
                className="text-sm font-medium text-foreground"
              >
                Default Primary Shift
              </label>
              <select
                id="modal-shift1"
                value={modalShift1}
                onChange={(e) => onChangeShift1(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:border-primary"
              >
                {shift1Options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}
