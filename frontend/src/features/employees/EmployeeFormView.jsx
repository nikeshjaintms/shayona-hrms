import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Briefcase,
  Clock,
  Edit3,
  Loader2,
  Save,
  Trash2,
  User,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { zodResolver } from '@/utils/zodResolver';
import { DepartmentJobTab } from './DepartmentJobTab';
import { EmployeeSummaryCard } from './EmployeeSummaryCard';
import { PersonalDetailsTab } from './PersonalDetailsTab';
import { ShiftWeeklyOffTab } from './ShiftWeeklyOffTab';
import {
  FIELD_TAB_MAP,
  getCitiesForState,
  isContractorCategory,
  resolveOptionLabel,
} from './employeeOptions';
import { employeeSchema } from './employeeSchema';

const TABS = [
  { id: 'personal', label: 'Personal Details', icon: User },
  { id: 'department', label: 'Department & Job', icon: Briefcase },
  { id: 'shift', label: 'Shift & Weekly Off', icon: Clock },
];

export function EmployeeFormView({
  formData,
  masterOptions,
  photoPreview = '',
  mode,
  employees,
  contractors = [],
  selectedId,
  isSaving,
  isDeleting,
  onSelectEmployee,
  onSelectPhotoFile,
  onRemovePhoto,
  onDirtyChange,
  onEdit,
  onSave,
  onCancel,
  onDelete,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('personal');
  const isEditing = mode === 'add' || mode === 'edit';

  const {
    control,
    setValue,
    trigger,
    reset,
    setError,
    clearErrors,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm({
    defaultValues: formData,
    resolver: zodResolver(employeeSchema),
    mode: 'onBlur',
  });

  const watchedValues = useWatch({ control });
  const currentValues = { ...formData, ...watchedValues };

  useEffect(() => {
    if (!isDirty) {
      const depts = masterOptions.departments || [];
      const desigs = masterOptions.designations || [];
      const deptValid =
        mode !== 'edit' ||
        masterOptions.isLoading ||
        !formData.departmentId ||
        depts.some((d) => d.id === formData.departmentId);
      const desigValid =
        mode !== 'edit' ||
        masterOptions.isLoading ||
        !formData.designationId ||
        desigs.some((d) => d.id === formData.designationId);
      reset({
        ...formData,
        ...(deptValid ? {} : { departmentId: '', departmentName: '' }),
        ...(desigValid ? {} : { designationId: '', designationName: '' }),
      });
    }
  }, [
    selectedId,
    mode,
    formData,
    isDirty,
    reset,
    masterOptions.isLoading,
    masterOptions.departments,
    masterOptions.designations,
  ]);

  useEffect(() => {
    onDirtyChange?.(isEditing && isDirty);
    return () => onDirtyChange?.(false);
  }, [isEditing, isDirty, onDirtyChange]);

  const fieldErrors = {};
  for (const [key, errObj] of Object.entries(errors)) {
    if (errObj?.message) {
      fieldErrors[key] = errObj.message;
    }
  }

  const citiesForState = getCitiesForState(
    currentValues.state,
    masterOptions.statesAndCities
  );
  const cityOptions =
    currentValues.city && !citiesForState.includes(currentValues.city)
      ? [currentValues.city, ...citiesForState]
      : citiesForState;

  const tabErrorCounts = { personal: 0, department: 0, shift: 0 };
  for (const [field, message] of Object.entries(fieldErrors)) {
    if (!message) continue;
    const tab = FIELD_TAB_MAP[field];
    if (tab) tabErrorCounts[tab] += 1;
  }

  const validateSingleField = (field) => {
    trigger(field);
  };

  const handleFieldInput = (field, value) => {
    setValue(field, value, {
      shouldDirty: true,
      shouldValidate: Boolean(fieldErrors[field]),
    });
    if (field === 'employeeCode') {
      setValue('userId', value, { shouldDirty: true });
    }
  };

  const handleStateChange = (nextState) => {
    const validCities = getCitiesForState(
      nextState,
      masterOptions.statesAndCities
    );
    const nextCity = validCities.includes(currentValues.city)
      ? currentValues.city
      : '';
    setValue('state', nextState, { shouldDirty: true, shouldValidate: true });
    setValue('city', nextCity, {
      shouldDirty: true,
      shouldValidate: Boolean(fieldErrors.city),
    });
  };

  const handleDateChange = (dateField, enabledField, value) => {
    setValue(dateField, value, { shouldDirty: true, shouldValidate: true });
    setValue(enabledField, Boolean(value), { shouldDirty: true });
    if (dateField === 'dateOfBirth' && currentValues.joiningDate) {
      trigger('joiningDate');
    }
    if (dateField === 'joiningDate' && currentValues.resignDate) {
      trigger('resignDate');
    }
  };

  const handleSaturdayToggle = (field, ordinal) => {
    if (!isEditing) return;
    const current = Array.isArray(currentValues[field])
      ? currentValues[field]
      : [];
    const next = current.includes(ordinal)
      ? current.filter((n) => n !== ordinal)
      : [...current, ordinal].sort((a, b) => a - b);
    setValue(field, next, { shouldDirty: true });
  };

  const handleCompositeSelect = (idField, nameField, options, nextId) => {
    const nextName = resolveOptionLabel(options, nextId);
    setValue(idField, nextId, { shouldDirty: true, shouldValidate: true });
    setValue(nameField, nextName, { shouldDirty: true });

    if (idField === 'categoryId') {
      if (isContractorCategory(nextId)) {
        clearErrors();
      } else {
        setValue('contractorId', '', { shouldDirty: true });
        setValue('contractorName', '', { shouldDirty: true });
        clearErrors('contractorId');
      }
    }
  };

  const handleContractorSelect = (nextContractorId) => {
    const matched = contractors.find((c) => c.id === nextContractorId);
    const nextContractorName = matched ? matched.contractorName : '';
    setValue('contractorId', nextContractorId, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue('contractorName', nextContractorName, { shouldDirty: true });
  };

  const handlePhotoError = (msg) => {
    if (msg) {
      setError('photo', { type: 'manual', message: msg });
    } else {
      clearErrors('photo');
    }
  };

  const handleRemovePhotoField = () => {
    setValue('photo', '', { shouldDirty: true });
    onRemovePhoto?.();
  };

  const onValidSubmit = (validData) => {
    if (!isEditing) return;
    onSave({ ...validData, userId: validData.employeeCode });
  };

  const onInvalidSubmit = (formErrors) => {
    const errorFields = Object.keys(formErrors).filter(
      (key) => key !== 'photo'
    );
    if (errorFields.length > 0) {
      const firstTab =
        TABS.find((t) => errorFields.some((f) => FIELD_TAB_MAP[f] === t.id))
          ?.id || 'personal';
      setActiveTab(firstTab);
      toast.error(
        `Please fix ${errorFields.length} validation error(s) before saving.`
      );
    }
  };

  const handleCancelClick = () => {
    onCancel();
  };

  const currentTabIndex = TABS.findIndex((t) => t.id === activeTab);

  return (
    <form
      onSubmit={handleSubmit(onValidSubmit, onInvalidSubmit)}
      noValidate
      className="space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs sm:px-6">
        <div className="flex items-center gap-3">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            <ArrowLeft className="h-4 w-4" />
            Back to Directory
          </Button>

          {mode !== 'add' && employees.length > 1 && (
            <select
              aria-label="Switch employee record"
              value={selectedId || ''}
              onChange={(e) => {
                clearErrors();
                onSelectEmployee(e.target.value);
              }}
              disabled={isEditing}
              className="hidden h-8 rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:border-primary disabled:opacity-60 md:block"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.employeeCode} · {emp.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isEditing ? (
            <>
              {selectedId && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isDeleting}
                  onClick={onDelete}
                  className="border-brand-magenta/30 text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta"
                >
                  <Trash2 className="h-4 w-4" />
                  {isDeleting ? 'Deleting...' : 'Delete'}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  clearErrors();
                  onEdit();
                }}
              >
                <Edit3 className="h-4 w-4" />
                Edit Employee
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={handleCancelClick}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    {mode === 'add' ? 'Create Employee' : 'Save Changes'}
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </div>

      <EmployeeSummaryCard
        formData={currentValues}
        photoPreview={photoPreview}
        mode={mode}
        isEditing={isEditing}
        tabs={TABS}
        activeTab={activeTab}
        tabErrorCounts={tabErrorCounts}
        photoError={fieldErrors.photo}
        onSelectTab={setActiveTab}
        onSelectPhotoFile={onSelectPhotoFile}
        onRemovePhoto={handleRemovePhotoField}
        onPhotoError={handlePhotoError}
      />

      {activeTab === 'personal' && (
        <PersonalDetailsTab
          formData={currentValues}
          fieldErrors={fieldErrors}
          masterOptions={masterOptions}
          contractors={contractors}
          cityOptions={cityOptions}
          isEditing={isEditing}
          onFieldInput={handleFieldInput}
          onDateChange={handleDateChange}
          onStateChange={handleStateChange}
          onCompositeSelect={handleCompositeSelect}
          onContractorSelect={handleContractorSelect}
          onValidateField={validateSingleField}
        />
      )}

      {activeTab === 'department' && (
        <DepartmentJobTab
          formData={currentValues}
          fieldErrors={fieldErrors}
          masterOptions={masterOptions}
          isEditing={isEditing}
          onFieldInput={handleFieldInput}
          onDateChange={handleDateChange}
          onCompositeSelect={handleCompositeSelect}
          onValidateField={validateSingleField}
        />
      )}

      {activeTab === 'shift' && (
        <ShiftWeeklyOffTab
          formData={currentValues}
          fieldErrors={fieldErrors}
          masterOptions={masterOptions}
          isEditing={isEditing}
          onFieldInput={handleFieldInput}
          onChangeField={handleFieldInput}
          onSaturdayToggle={handleSaturdayToggle}
          onValidateField={validateSingleField}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5 shadow-xs">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentTabIndex <= 0}
            onClick={() => setActiveTab(TABS[currentTabIndex - 1].id)}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentTabIndex >= TABS.length - 1}
            onClick={() => setActiveTab(TABS[currentTabIndex + 1].id)}
          >
            Next Section
          </Button>
        </div>

        {isEditing && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={handleCancelClick}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  {mode === 'add' ? 'Create Employee' : 'Save Changes'}
                </>
              )}
            </Button>
          </div>
        )}
      </div>
    </form>
  );
}
