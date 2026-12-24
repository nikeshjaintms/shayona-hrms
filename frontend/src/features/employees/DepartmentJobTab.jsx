import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Field } from './EmployeeFormField';
import { getControlClass, selectBaseClass } from './employeeFormStyles';

export function DepartmentJobTab({
  formData,
  fieldErrors,
  masterOptions,
  isEditing,
  onFieldInput,
  onDateChange,
  onCompositeSelect,
  onValidateField,
}) {
  const compositeFields = [
    {
      label: 'Company',
      id: 'emp-company',
      idField: 'companyId',
      nameField: 'companyName',
      options: masterOptions.companies || [],
    },
    {
      label: 'Department',
      id: 'emp-dept',
      idField: 'departmentId',
      nameField: 'departmentName',
      options: masterOptions.departments || [],
      showOptionLabel: true,
    },
    {
      label: 'Designation',
      id: 'emp-desig',
      idField: 'designationId',
      nameField: 'designationName',
      options: masterOptions.designations || [],
      showOptionLabel: true,
    },
  ];
  const statusOptions = masterOptions.statusOptions || [];
  const otAllowedOptions = masterOptions.otAllowedOptions || [];
  const entryRequiredOptions = masterOptions.entryRequiredOptions || [];

  return (
    <div className="space-y-6 rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
      <div>
        <h3 className="text-base font-semibold text-foreground">
          Department &amp; Employment Details
        </h3>
        <p className="text-xs text-muted-foreground">
          Company assignment, role, biometric card, and employment status.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {compositeFields.map((cfg) => (
          <Field
            key={cfg.idField}
            label={cfg.label}
            htmlFor={cfg.id}
            required
            error={fieldErrors[cfg.idField]}
          >
            <select
              id={cfg.id}
              value={
                cfg.idField === 'companyId' ||
                cfg.options.some((option) => option.id === formData[cfg.idField])
                  ? formData[cfg.idField]
                  : ''
              }
              aria-invalid={Boolean(fieldErrors[cfg.idField])}
              onChange={(e) =>
                onCompositeSelect(
                  cfg.idField,
                  cfg.nameField,
                  cfg.options,
                  e.target.value
                )
              }
              disabled={!isEditing}
              className={getControlClass(
                selectBaseClass,
                Boolean(fieldErrors[cfg.idField])
              )}
            >
              {(cfg.idField === 'departmentId' || cfg.idField === 'designationId') &&
                !cfg.options.some((option) => option.id === formData[cfg.idField]) && (
                  <option value="">
                    {cfg.options.length > 0
                      ? cfg.idField === 'departmentId'
                        ? 'Select department...'
                        : 'Select designation...'
                      : cfg.idField === 'departmentId'
                        ? 'No active departments in Department Master'
                        : 'No active designations in Designation Master'}
                  </option>
                )}
              {cfg.idField === 'companyId' &&
                formData[cfg.idField] &&
                !cfg.options.some(
                  (option) => option.id === formData[cfg.idField]
                ) && (
                  <option value={formData[cfg.idField]}>
                    {formData[cfg.nameField] || formData[cfg.idField]}
                  </option>
                )}
              {cfg.options.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {cfg.showOptionLabel ? opt.label || opt.id : opt.id}
                </option>
              ))}
            </select>
          </Field>
        ))}

        <Field
          label="Employment Status"
          htmlFor="emp-status"
          required
          error={fieldErrors.status}
        >
          <select
            id="emp-status"
            value={formData.status}
            aria-invalid={Boolean(fieldErrors.status)}
            onChange={(e) => {
              const nextStatus = e.target.value;
              onFieldInput('status', nextStatus);
              onValidateField('resignDate', { ...formData, status: nextStatus });
            }}
            disabled={!isEditing}
            className={getControlClass(
              selectBaseClass,
              Boolean(fieldErrors.status)
            )}
          >
            {statusOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Swipe Card Number"
          htmlFor="emp-swipe"
          required
          error={fieldErrors.swipeCardNo}
        >
          <Input
            id="emp-swipe"
            value={formData.swipeCardNo}
            aria-invalid={Boolean(fieldErrors.swipeCardNo)}
            onChange={(e) => onFieldInput('swipeCardNo', e.target.value)}
            onBlur={() => onValidateField('swipeCardNo')}
            disabled={!isEditing}
            placeholder="e.g. 11620670"
            className={getControlClass(
              'h-10 font-mono',
              Boolean(fieldErrors.swipeCardNo)
            )}
          />
        </Field>

        <Field
          label="Joining Date"
          htmlFor="emp-join"
          required
          error={fieldErrors.joiningDate}
        >
          <DatePicker
            id="emp-join"
            ariaLabel="Joining Date"
            value={formData.joiningDate}
            ariaInvalid={Boolean(fieldErrors.joiningDate)}
            onChange={(nextDate) =>
              onDateChange('joiningDate', 'joiningDateEnabled', nextDate)
            }
            onBlur={() => onValidateField('joiningDate')}
            disabled={!isEditing}
          />
        </Field>

        <Field
          label="Resign Date"
          htmlFor="emp-resign"
          required={formData.status === 'Resigned'}
          hint={formData.status === 'Resigned' ? 'Required' : 'Optional'}
          error={fieldErrors.resignDate}
        >
          <DatePicker
            id="emp-resign"
            ariaLabel="Resign Date"
            clearable
            value={formData.resignDate}
            ariaInvalid={Boolean(fieldErrors.resignDate)}
            onChange={(nextDate) =>
              onDateChange('resignDate', 'resignDateEnabled', nextDate)
            }
            onBlur={() => onValidateField('resignDate')}
            disabled={!isEditing}
          />
        </Field>

        <Field
          label="Overtime Allowed"
          required
          error={fieldErrors.otAllowed}
        >
          <div className="grid h-10 grid-cols-2 gap-2 rounded-lg border border-input bg-[#f8fcfe] p-1">
            {otAllowedOptions.map((opt) => {
              const selected = formData.otAllowed === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={!isEditing}
                  onClick={() => onFieldInput('otAllowed', opt.value)}
                  className={
                    selected
                      ? 'cursor-pointer rounded-md bg-card text-xs font-semibold text-secondary shadow-xs disabled:cursor-not-allowed'
                      : 'cursor-pointer rounded-md text-xs font-medium text-muted-foreground hover:text-foreground disabled:cursor-not-allowed'
                  }
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </Field>

        <Field
          label="Daily Punches Required"
          htmlFor="emp-entry-req"
          hint="Optional"
          error={fieldErrors.entryRequired}
        >
          <select
            id="emp-entry-req"
            value={formData.entryRequired || ''}
            aria-invalid={Boolean(fieldErrors.entryRequired)}
            onChange={(e) => onFieldInput('entryRequired', e.target.value)}
            disabled={!isEditing}
            className={getControlClass(
              selectBaseClass,
              Boolean(fieldErrors.entryRequired)
            )}
          >
            <option value="">Any (Multiple IN / OUT)</option>
            {entryRequiredOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </div>
  );
}
