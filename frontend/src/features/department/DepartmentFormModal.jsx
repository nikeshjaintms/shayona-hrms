import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { confirmDiscardChanges } from '@/utils/confirmUnsavedChanges';
import { zodResolver } from '@/utils/zodResolver';
import { departmentSchema } from './DepartmentSchema';

function FormField({ label, htmlFor, error, span2 = false, children }) {
  return (
    <div className={`space-y-1.5 ${span2 ? 'sm:col-span-2' : ''}`.trim()}>
      <label htmlFor={htmlFor} className="text-xs font-semibold text-foreground">
        {label} <span className="text-brand-magenta">*</span>
      </label>
      {children}
      {error && (
        <p role="alert" className="text-xs text-brand-magenta">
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

export function DepartmentFormModal({
  open,
  isEditing,
  initialData,
  isSaving,
  serverError,
  onClearServerError,
  onSubmit,
  onClose,
}) {
  const {
    control,
    setValue,
    trigger,
    reset,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm({
    defaultValues: initialData,
    resolver: zodResolver(departmentSchema),
    mode: 'onBlur',
  });

  useEffect(() => {
    if (open) {
      reset(initialData);
    }
  }, [open, initialData, reset]);

  const formData = useWatch({ control });

  const handleFieldChange = (field, value) => {
    setValue(field, value, {
      shouldDirty: true,
      shouldValidate: Boolean(errors[field]),
    });
    onClearServerError?.();
  };

  const handleRequestClose = async () => {
    if (isSaving) return;
    if (!(await confirmDiscardChanges(isDirty))) return;
    onClose();
  };

  const handleFormSubmit = handleSubmit((validData) => {
    onSubmit(validData);
  });

  return (
    <Modal
      open={open}
      onClose={handleRequestClose}
      title={isEditing ? 'Edit Department' : 'Add Department'}
      titleId="Department-modal-title"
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
            form="Department-form"
            size="sm"
            disabled={isSaving}
          >
            {isSaving ? 'Saving...' : 'Save Department'}
          </Button>
        </>
      }
    >
      <form
        id="Department-form"
        onSubmit={handleFormSubmit}
        noValidate
        className="grid gap-4 p-5 sm:grid-cols-2"
      >
        {serverError && (
          <AlertBanner
            type="error"
            message={serverError}
            className="sm:col-span-2 text-xs"
          />
        )}

        <FormField
          label="Department Code"
          htmlFor="con-code"
          error={errors.DepartmentCode?.message}
        >
          <Input
            id="con-code"
            value={formData.DepartmentCode || ''}
            aria-invalid={Boolean(errors.DepartmentCode)}
            onChange={(e) =>
              handleFieldChange('DepartmentCode', e.target.value.toUpperCase())
            }
            onBlur={() => trigger('DepartmentCode')}
            placeholder="DEP-001"
            className={getInputClass(Boolean(errors.DepartmentCode), 'font-mono')}
          />
        </FormField>

        <FormField
          label="Status"
          htmlFor="con-status"
          error={errors.status?.message}
        >
          <select
            id="con-status"
            value={formData.status || 'Active'}
            aria-invalid={Boolean(errors.status)}
            onChange={(e) => handleFieldChange('status', e.target.value)}
            onBlur={() => trigger('status')}
            className={`flex h-9 w-full rounded-lg border bg-card px-3 text-sm text-foreground ${
              errors.status ? 'border-brand-magenta' : 'border-input'
            }`}
          >
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </FormField>

        <FormField
          label="Department Name"
          htmlFor="con-name"
          error={errors.DepartmentName?.message}
          span2
        >
          <Input
            id="con-name"
            value={formData.DepartmentName || ''}
            aria-invalid={Boolean(errors.DepartmentName)}
            onChange={(e) =>
              handleFieldChange('DepartmentName', e.target.value)
            }
            onBlur={() => trigger('DepartmentName')}
            placeholder="e.g. Glass Production"
            className={getInputClass(Boolean(errors.DepartmentName))}
          />
        </FormField>

      </form>
    </Modal>
  );
}
