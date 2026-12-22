import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { MonthPicker } from '@/components/ui/month-picker';
import { SearchableDropdown } from '@/components/ui/searchable-dropdown';
import { useGetDepartmentsQuery } from '@/features/department/departmentApi';
import { useGetEmployeesQuery } from '@/features/employees/employeeApi';
import { confirmDiscardChanges } from '@/utils/confirmUnsavedChanges';
import { zodResolver } from '@/utils/zodResolver';
import { salarySchema } from './salarySchema';

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

function FormField({ label, htmlFor, required = false, error, span2 = false, children }) {
  return (
    <div className={`space-y-1.5 ${span2 ? 'sm:col-span-2' : ''}`.trim()}>
      <label htmlFor={htmlFor} className="text-xs font-semibold text-foreground">
        {label}
        {required && <span className="ml-1 text-brand-magenta">*</span>}
      </label>
      {children}
      {error && (
        <p role="alert" className="text-xs font-medium text-brand-magenta">
          {error}
        </p>
      )}
    </div>
  );
}

function getInputClass(hasError, extra = '') {
  const errCls = hasError
    ? 'border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20'
    : '';
  return `${errCls} ${extra}`.trim();
}

const currency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

export function SalaryFormModal({
  open,
  editingSalary,
  initialData,
  isSaving,
  serverError,
  onClearServerError,
  onSubmit,
  onClose,
}) {
  const isEditing = Boolean(editingSalary);

  const {
    control,
    setValue,
    trigger,
    reset,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm({
    defaultValues: initialData,
    resolver: zodResolver(salarySchema),
    mode: 'onBlur',
  });

  useEffect(() => {
    if (open) {
      reset(initialData);
    }
  }, [open, initialData, reset]);

  const formData = useWatch({ control });
  const selectedDepartment = formData?.department || '';

  const { data: departmentData } = useGetDepartmentsQuery(
    { activeOnly: true, limit: 500 },
    { skip: !open }
  );

  const { data: employeeData, isFetching: isLoadingEmployees } =
    useGetEmployeesQuery(
      {
        department: selectedDepartment || undefined,
        status: isEditing ? undefined : 'Active',
        limit: 500,
      },
      { skip: !open }
    );

  const departmentOptions = useMemo(() => {
    const byName = new Map();
    for (const dept of departmentData?.departments || []) {
      const name = String(
        dept.DepartmentName || dept.departmentName || ''
      ).trim();
      const code = String(
        dept.DepartmentCode || dept.departmentCode || ''
      ).trim();
      if (name && !byName.has(name)) {
        byName.set(name, code);
      }
    }
    if (editingSalary?.departmentName && !byName.has(editingSalary.departmentName)) {
      byName.set(editingSalary.departmentName, '');
    }
    return [
      { value: '', label: 'All Departments' },
      ...Array.from(byName.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, code]) => ({
          value: name,
          label: name,
          sublabel: code || undefined,
          searchText: `${code} ${name}`.trim(),
        })),
    ];
  }, [departmentData, editingSalary]);

  const employees = useMemo(
    () => employeeData?.employees || [],
    [employeeData]
  );

  const employeeOptions = useMemo(() => {
    const list = employees.map((emp) => ({
      value: String(emp.id),
      label: `${emp.employeeCode} - ${emp.name}`,
      sublabel: emp.departmentName || '',
      searchText: `${emp.employeeCode} ${emp.name} ${emp.departmentName || ''} ${emp.designationName || ''}`,
    }));

    if (
      editingSalary &&
      (!selectedDepartment ||
        selectedDepartment === editingSalary.departmentName) &&
      !list.some((opt) => opt.value === String(editingSalary.employeeId))
    ) {
      list.unshift({
        value: String(editingSalary.employeeId),
        label: `${editingSalary.employeeCode} - ${editingSalary.employeeName}`,
        sublabel: editingSalary.departmentName || '',
        searchText: `${editingSalary.employeeCode} ${editingSalary.employeeName} ${editingSalary.departmentName || ''}`,
      });
    }

    return list;
  }, [employees, editingSalary, selectedDepartment]);

  const handleFieldChange = (field, value) => {
    setValue(field, value, {
      shouldDirty: true,
      shouldValidate: Boolean(errors[field]),
    });
    onClearServerError?.();
  };

  const handleDepartmentChange = (nextDepartment) => {
    setValue('department', nextDepartment, { shouldDirty: true });
    onClearServerError?.();

    const currentEmpId = String(formData?.employeeId || '');
    if (currentEmpId) {
      const currentEmp =
        employees.find((e) => String(e.id) === currentEmpId) ||
        (editingSalary && String(editingSalary.employeeId) === currentEmpId
          ? { departmentName: editingSalary.departmentName }
          : null);
      if (
        nextDepartment &&
        currentEmp &&
        currentEmp.departmentName !== nextDepartment
      ) {
        setValue('employeeId', '', {
          shouldDirty: true,
          shouldValidate: Boolean(errors.employeeId),
        });
      }
    }
  };

  const handleRequestClose = async () => {
    if (isSaving) return;
    if (!(await confirmDiscardChanges(isDirty))) return;
    onClose();
  };

  const handleFormSubmit = handleSubmit((validData) => {
    const workingDaysPerMonth = Number(validData.workingDaysPerMonth || 26) || 26;
    const workingHoursPerDay = Number(validData.workingHoursPerDay || 8) || 8;
    const perHourCharge = Number(validData.perHourCharge);
    const perDaySalary = round2(perHourCharge * workingHoursPerDay);
    const basicSalary = round2(perDaySalary * workingDaysPerMonth);
    const hra = Number(validData.hra || 0);
    const allowances = Number(validData.allowances || 0);
    const deductions = Number(validData.deductions || 0);
    const medicalAmount =
      validData.medicalOption === 'Yes'
        ? Number(validData.medicalAmount || 0)
        : 0;
    const pfAmount = Number(validData.pfAmount || 0);

    onSubmit({
      salaryMonth: validData.salaryMonth,
      effectiveDate: validData.effectiveDate,
      department: validData.department,
      employeeId: Number(validData.employeeId),
      salaryType: 'Per Hour',
      basicSalary,
      perDaySalary,
      perHourCharge,
      workingDaysPerMonth,
      workingHoursPerDay,
      hra,
      allowances,
      deductions,
      medicalOption: validData.medicalOption,
      medicalAmount,
      pfAmount,
      status: validData.status,
    });
  });

  const daysPreview = Number(formData?.workingDaysPerMonth || 26) || 26;
  const hoursPreview = Number(formData?.workingHoursPerDay || 8) || 8;
  const perHourPreview = Number(formData?.perHourCharge || 0);
  const perDayPreview = round2(perHourPreview * hoursPreview);
  const effectiveBasicPreview = round2(perDayPreview * daysPreview);

  const grossPreview =
    effectiveBasicPreview +
    Number(formData?.hra || 0) +
    Number(formData?.allowances || 0) +
    (formData?.medicalOption === 'Yes'
      ? Number(formData?.medicalAmount || 0)
      : 0);
  const netPreview =
    grossPreview -
    Number(formData?.deductions || 0) -
    Number(formData?.pfAmount || 0);

  return (
    <Modal
      open={open}
      onClose={handleRequestClose}
      title={isEditing ? 'Edit Salary Structure' : 'Add Salary Structure'}
      subtitle="Select a department and employee, and set per-hour salary charges."
      titleId="salary-modal-title"
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRequestClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="salary-form"
            size="sm"
            disabled={isSaving}
          >
            {isSaving
              ? 'Saving...'
              : isEditing
                ? 'Update Salary'
                : 'Save Salary'}
          </Button>
        </>
      }
    >
      <form
        id="salary-form"
        onSubmit={handleFormSubmit}
        noValidate
        className="max-h-[75vh] space-y-4 overflow-y-auto p-5"
      >
        {serverError && (
          <AlertBanner type="error" message={serverError} className="text-xs" />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Salary Month"
            htmlFor="salary-modal-month"
            required
            error={errors.salaryMonth?.message}
          >
            <MonthPicker
              id="salary-modal-month"
              ariaLabel="Salary Month"
              value={formData?.salaryMonth || ''}
              ariaInvalid={Boolean(errors.salaryMonth)}
              onChange={(nextMonth) => {
                handleFieldChange('salaryMonth', nextMonth);
                if (
                  nextMonth &&
                  (!formData?.effectiveDate ||
                    !formData.effectiveDate.startsWith(nextMonth))
                ) {
                  setValue('effectiveDate', `${nextMonth}-01`, {
                    shouldDirty: true,
                    shouldValidate: Boolean(errors.effectiveDate),
                  });
                }
              }}
              onBlur={() => trigger('salaryMonth')}
            />
          </FormField>

          <FormField
            label="Date"
            htmlFor="salary-modal-date"
            required
            error={errors.effectiveDate?.message}
          >
            <DatePicker
              id="salary-modal-date"
              ariaLabel="Salary Date"
              align="right"
              value={formData?.effectiveDate || ''}
              ariaInvalid={Boolean(errors.effectiveDate)}
              onChange={(nextDate) => {
                handleFieldChange('effectiveDate', nextDate);
                if (nextDate && /^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
                  setValue('salaryMonth', nextDate.slice(0, 7), {
                    shouldDirty: true,
                    shouldValidate: Boolean(errors.salaryMonth),
                  });
                }
              }}
              onBlur={() => trigger('effectiveDate')}
            />
          </FormField>

          <FormField
            label="Department"
            htmlFor="salary-department"
            error={errors.department?.message}
          >
            <SearchableDropdown
              id="salary-department"
              ariaLabel="Department"
              value={formData?.department || ''}
              options={departmentOptions}
              placeholder="All Departments"
              searchPlaceholder="Search department..."
              emptyText="No departments found."
              clearable
              hasError={Boolean(errors.department)}
              onChange={handleDepartmentChange}
            />
          </FormField>

          <FormField
            label="Employee"
            htmlFor="salary-employee"
            required
            error={errors.employeeId?.message}
          >
            <SearchableDropdown
              id="salary-employee"
              ariaLabel="Employee"
              value={formData?.employeeId || ''}
              options={employeeOptions}
              placeholder={
                isLoadingEmployees
                  ? 'Loading employees...'
                  : selectedDepartment
                    ? `Select employee in ${selectedDepartment}...`
                    : 'Select employee...'
              }
              searchPlaceholder="Search employee name or code..."
              emptyText={
                selectedDepartment
                  ? `No employees found in ${selectedDepartment}.`
                  : 'No employees found.'
              }
              hasError={Boolean(errors.employeeId)}
              onChange={(val) => {
                handleFieldChange('employeeId', val);
                trigger('employeeId');
              }}
              onBlur={() => trigger('employeeId')}
            />
          </FormField>

          <FormField
            label="Per Hour Charges"
            htmlFor="salary-per-hour"
            required
            error={errors.perHourCharge?.message}
          >
            <Input
              id="salary-per-hour"
              type="number"
              min="0"
              step="0.01"
              value={formData?.perHourCharge || ''}
              aria-invalid={Boolean(errors.perHourCharge)}
              onChange={(e) => {
                handleFieldChange('perHourCharge', e.target.value);
                if (errors.deductions) trigger('deductions');
              }}
              onBlur={() => {
                trigger('perHourCharge');
                if (formData?.deductions) trigger('deductions');
              }}
              placeholder="e.g. 150"
              className={getInputClass(Boolean(errors.perHourCharge), 'h-10')}
            />
          </FormField>

          <FormField
            label="Working Hours / Day"
            htmlFor="salary-working-hours"
            error={errors.workingHoursPerDay?.message}
          >
            <Input
              id="salary-working-hours"
              type="number"
              min="0.5"
              max="24"
              step="0.5"
              value={formData?.workingHoursPerDay || ''}
              aria-invalid={Boolean(errors.workingHoursPerDay)}
              onChange={(e) => {
                handleFieldChange('workingHoursPerDay', e.target.value);
                if (errors.deductions) trigger('deductions');
              }}
              onBlur={() => trigger('workingHoursPerDay')}
              placeholder="8"
              className={getInputClass(
                Boolean(errors.workingHoursPerDay),
                'h-10'
              )}
            />
          </FormField>

          <FormField
            label="Working Days / Month"
            htmlFor="salary-working-days"
            error={errors.workingDaysPerMonth?.message}
          >
            <Input
              id="salary-working-days"
              type="number"
              min="1"
              max="31"
              step="1"
              value={formData?.workingDaysPerMonth || ''}
              aria-invalid={Boolean(errors.workingDaysPerMonth)}
              onChange={(e) => {
                handleFieldChange('workingDaysPerMonth', e.target.value);
                if (errors.deductions) trigger('deductions');
              }}
              onBlur={() => trigger('workingDaysPerMonth')}
              placeholder="26"
              className={getInputClass(
                Boolean(errors.workingDaysPerMonth),
                'h-10'
              )}
            />
          </FormField>

          <FormField label="HRA" htmlFor="salary-hra" error={errors.hra?.message}>
            <Input
              id="salary-hra"
              type="number"
              min="0"
              step="0.01"
              value={formData?.hra || ''}
              aria-invalid={Boolean(errors.hra)}
              onChange={(e) => {
                handleFieldChange('hra', e.target.value);
                if (errors.deductions) trigger('deductions');
              }}
              onBlur={() => {
                trigger('hra');
                if (formData?.deductions) trigger('deductions');
              }}
              placeholder="0"
              className={getInputClass(Boolean(errors.hra), 'h-10')}
            />
          </FormField>

          <FormField
            label="Allowances"
            htmlFor="salary-allowances"
            error={errors.allowances?.message}
          >
            <Input
              id="salary-allowances"
              type="number"
              min="0"
              step="0.01"
              value={formData?.allowances || ''}
              aria-invalid={Boolean(errors.allowances)}
              onChange={(e) => {
                handleFieldChange('allowances', e.target.value);
                if (errors.deductions) trigger('deductions');
              }}
              onBlur={() => {
                trigger('allowances');
                if (formData?.deductions) trigger('deductions');
              }}
              placeholder="0"
              className={getInputClass(Boolean(errors.allowances), 'h-10')}
            />
          </FormField>

          <FormField
            label="Deductions"
            htmlFor="salary-deductions"
            error={errors.deductions?.message}
          >
            <Input
              id="salary-deductions"
              type="number"
              min="0"
              step="0.01"
              value={formData?.deductions || ''}
              aria-invalid={Boolean(errors.deductions)}
              onChange={(e) => handleFieldChange('deductions', e.target.value)}
              onBlur={() => trigger('deductions')}
              placeholder="0"
              className={getInputClass(Boolean(errors.deductions), 'h-10')}
            />
          </FormField>

          <FormField
            label="Medical"
            htmlFor="salary-medical"
            error={errors.medicalOption?.message}
          >
            <select
              id="salary-medical"
              value={formData?.medicalOption || 'No'}
              onChange={(e) => {
                const nextOpt = e.target.value;
                handleFieldChange('medicalOption', nextOpt);
                if (nextOpt === 'No') {
                  setValue('medicalAmount', '', { shouldDirty: true });
                }
                if (errors.deductions) trigger('deductions');
              }}
              className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:border-primary focus-visible:outline-none"
            >
              <option value="No">No</option>
              <option value="Yes">Yes</option>
            </select>
          </FormField>

          {formData?.medicalOption === 'Yes' && (
            <FormField
              label="Medical Amount"
              htmlFor="salary-medical-amount"
              required
              error={errors.medicalAmount?.message}
            >
              <Input
                id="salary-medical-amount"
                type="number"
                min="0"
                step="0.01"
                value={formData?.medicalAmount || ''}
                aria-invalid={Boolean(errors.medicalAmount)}
                onChange={(e) => {
                  handleFieldChange('medicalAmount', e.target.value);
                  if (errors.deductions) trigger('deductions');
                }}
                onBlur={() => {
                  trigger('medicalAmount');
                  if (formData?.deductions) trigger('deductions');
                }}
                placeholder="e.g. 1500"
                className={getInputClass(
                  Boolean(errors.medicalAmount),
                  'h-10'
                )}
              />
            </FormField>
          )}

          <FormField
            label="PF Amount"
            htmlFor="salary-pf"
            error={errors.pfAmount?.message}
          >
            <Input
              id="salary-pf"
              type="number"
              min="0"
              step="0.01"
              value={formData?.pfAmount || ''}
              aria-invalid={Boolean(errors.pfAmount)}
              onChange={(e) => {
                handleFieldChange('pfAmount', e.target.value);
                if (errors.deductions) trigger('deductions');
              }}
              onBlur={() => {
                trigger('pfAmount');
                if (formData?.deductions) trigger('deductions');
              }}
              placeholder="0"
              className={getInputClass(Boolean(errors.pfAmount), 'h-10')}
            />
          </FormField>

          <FormField
            label="Status"
            htmlFor="salary-status"
            error={errors.status?.message}
          >
            <select
              id="salary-status"
              value={formData?.status || 'Active'}
              onChange={(e) => handleFieldChange('status', e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:border-primary focus-visible:outline-none"
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-[#f8fcfe] px-4 py-2.5 text-xs sm:grid-cols-4">
          <span>
            Per Hour:{' '}
            <strong className="text-primary">
              {currency(perHourPreview)}
            </strong>
          </span>
          <span>
            Per Day Eq.:{' '}
            <strong className="text-foreground">
              {currency(perDayPreview)}
            </strong>
          </span>
          <span>
            Monthly Gross:{' '}
            <strong className="text-foreground">
              {currency(grossPreview)}
            </strong>
          </span>
          <span>
            Monthly Net:{' '}
            <strong
              className={
                netPreview < 0 ? 'text-brand-magenta' : 'text-secondary'
              }
            >
              {currency(netPreview)}
            </strong>
          </span>
        </div>
      </form>
    </Modal>
  );
}
