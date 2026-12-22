import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { confirmDiscardChanges } from '@/utils/confirmUnsavedChanges';
import { zodResolver } from '@/utils/zodResolver';
import { designationSchema } from './DesignationSchema';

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

export function DesignationFormModal({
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
    resolver: zodResolver(designationSchema),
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
      title={isEditing ? 'Edit Designation' : 'Add Designation'}
      titleId="designation-modal-title"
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
            form="designation-form"
            size="sm"
            disabled={isSaving}
          >
            {isSaving ? 'Saving...' : 'Save Designation'}
          </Button>
        </>
      }
    >
      <form
        id="designation-form"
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
          label="Designation Code"
          htmlFor="designation-code"
          error={errors.DesignationCode?.message}
        >
          <Input
            id="designation-code"
            value={formData.DesignationCode || ''}
            aria-invalid={Boolean(errors.DesignationCode)}
            onChange={(e) =>
              handleFieldChange('DesignationCode', e.target.value.toUpperCase())
            }
            onBlur={() => trigger('DesignationCode')}
            placeholder="DES-001"
            className={getInputClass(Boolean(errors.DesignationCode), 'font-mono')}
          />
        </FormField>

        <FormField
          label="Status"
          htmlFor="designation-status"
          error={errors.status?.message}
        >
          <select
            id="designation-status"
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
          label="Designation Name"
          htmlFor="designation-name"
          error={errors.DesignationName?.message}
          span2
        >
          <Input
            id="designation-name"
            value={formData.DesignationName || ''}
            aria-invalid={Boolean(errors.DesignationName)}
            onChange={(e) =>
              handleFieldChange('DesignationName', e.target.value)
            }
            onBlur={() => trigger('DesignationName')}
            placeholder="e.g. Production Supervisor"
            className={getInputClass(Boolean(errors.DesignationName))}
          />
        </FormField>
      </form>
    </Modal>
  );
}
