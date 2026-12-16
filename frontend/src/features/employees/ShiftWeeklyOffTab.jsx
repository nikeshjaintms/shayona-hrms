import { Field } from './EmployeeFormField';
import { getControlClass, selectBaseClass } from './employeeFormStyles';

export function ShiftWeeklyOffTab({
  formData,
  fieldErrors,
  masterOptions,
  isEditing,
  onFieldInput,
  onChangeField,
  onSaturdayToggle,
  onValidateField,
}) {
  const shiftTypeOptions = masterOptions.shiftTypes || [];
  const shift1Options = masterOptions.shifts || [];
  const weeklyOffDays = masterOptions.weeklyOffDays || [];
  const saturdayOrdinals = masterOptions.saturdayOrdinals || [];
  return (
    <div className="space-y-6 rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
      <div>
        <h3 className="text-base font-semibold text-foreground">
          Shift &amp; Weekly Off Rules
        </h3>
        <p className="text-xs text-muted-foreground">
          Configure shift schedule, weekly off days, Saturday rules, and
          overtime visibility.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field
          label="Shift Type"
          htmlFor="emp-shift-type"
          required
          error={fieldErrors.shiftType}
        >
          <select
            id="emp-shift-type"
            value={formData.shiftType}
            aria-invalid={Boolean(fieldErrors.shiftType)}
            onChange={(e) => onFieldInput('shiftType', e.target.value)}
            disabled={!isEditing}
            className={getControlClass(
              selectBaseClass,
              Boolean(fieldErrors.shiftType)
            )}
          >
            {shiftTypeOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Primary Shift"
          htmlFor="emp-shift1"
          required
          error={fieldErrors.shift1}
        >
          <select
            id="emp-shift1"
            value={formData.shift1}
            aria-invalid={Boolean(fieldErrors.shift1)}
            onChange={(e) => onFieldInput('shift1', e.target.value)}
            disabled={!isEditing}
            className={getControlClass(
              selectBaseClass,
              Boolean(fieldErrors.shift1)
            )}
          >
            {shift1Options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="1st Weekly Off"
          htmlFor="emp-wo1"
          required
          error={fieldErrors.weeklyOff1}
        >
          <select
            id="emp-wo1"
            value={formData.weeklyOff1}
            aria-invalid={Boolean(fieldErrors.weeklyOff1)}
            onChange={(e) => onFieldInput('weeklyOff1', e.target.value)}
            onBlur={() => onValidateField('weeklyOff1')}
            disabled={!isEditing}
            className={getControlClass(
              selectBaseClass,
              Boolean(fieldErrors.weeklyOff1)
            )}
          >
            {weeklyOffDays.map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="2nd Weekly Off"
          htmlFor="emp-wo2"
          error={fieldErrors.weeklyOff2}
        >
          <select
            id="emp-wo2"
            value={formData.weeklyOff2}
            aria-invalid={Boolean(fieldErrors.weeklyOff2)}
            onChange={(e) => onFieldInput('weeklyOff2', e.target.value)}
            disabled={!isEditing}
            className={getControlClass(
              selectBaseClass,
              Boolean(fieldErrors.weeklyOff2)
            )}
          >
            {weeklyOffDays.map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-[#f8fcfe] p-4">
          <div className="mb-1 text-sm font-semibold text-foreground">
            Saturday Full Off
          </div>
          <p className="mb-3 text-xs text-muted-foreground">
            Select which Saturdays of the month are full holidays.
          </p>
          <div className="flex flex-wrap gap-2">
            {saturdayOrdinals.map((ord) => {
              const active = formData.saturdayOff?.includes(ord.value);
              return (
                <button
                  key={ord.value}
                  type="button"
                  disabled={!isEditing}
                  onClick={() => onSaturdayToggle('saturdayOff', ord.value)}
                  className={
                    active
                      ? 'cursor-pointer rounded-lg border border-primary bg-primary px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs disabled:cursor-not-allowed disabled:opacity-75'
                      : 'cursor-pointer rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-75'
                  }
                >
                  {ord.label} Sat
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-[#f8fcfe] p-4">
          <div className="mb-1 text-sm font-semibold text-foreground">
            Saturday Half Day
          </div>
          <p className="mb-3 text-xs text-muted-foreground">
            Select which Saturdays of the month are half working days.
          </p>
          <div className="flex flex-wrap gap-2">
            {saturdayOrdinals.map((ord) => {
              const active = formData.saturdayHalfDay?.includes(ord.value);
              return (
                <button
                  key={ord.value}
                  type="button"
                  disabled={!isEditing}
                  onClick={() => onSaturdayToggle('saturdayHalfDay', ord.value)}
                  className={
                    active
                      ? 'cursor-pointer rounded-lg border border-secondary bg-secondary px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs disabled:cursor-not-allowed disabled:opacity-75'
                      : 'cursor-pointer rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground hover:border-secondary/40 disabled:cursor-not-allowed disabled:opacity-75'
                  }
                >
                  {ord.label} Sat
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border bg-[#f8fcfe] p-4">
        <div>
          <div className="text-sm font-semibold text-foreground">
            Show Overtime in Attendance
          </div>
          <div className="text-xs text-muted-foreground">
            Display calculated overtime hours on this employee&apos;s attendance
            and reports.
          </div>
        </div>
        <input
          type="checkbox"
          checked={Boolean(formData.showOvertime)}
          onChange={(e) => onChangeField('showOvertime', e.target.checked)}
          disabled={!isEditing}
          className="h-5 w-5 accent-primary"
        />
      </label>
    </div>
  );
}
