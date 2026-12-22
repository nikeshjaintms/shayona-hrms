import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { confirmDiscardChanges } from '@/utils/confirmUnsavedChanges';
import { zodResolver } from '@/utils/zodResolver';
import { contractorSchema } from './contractorSchema';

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

export function ContractorFormModal({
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
    resolver: zodResolver(contractorSchema),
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
      title={isEditing ? 'Edit Contractor' : 'Add Contractor'}
      titleId="contractor-modal-title"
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
            form="contractor-form"
            size="sm"
            disabled={isSaving}
          >
            {isSaving ? 'Saving...' : 'Save Contractor'}
          </Button>
        </>
      }
    >
      <form
        id="contractor-form"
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
          label="Contractor Code"
          htmlFor="con-code"
          error={errors.contractorCode?.message}
        >
          <Input
            id="con-code"
            value={formData.contractorCode || ''}
            aria-invalid={Boolean(errors.contractorCode)}
            onChange={(e) =>
              handleFieldChange('contractorCode', e.target.value.toUpperCase())
            }
            onBlur={() => trigger('contractorCode')}
            placeholder="CON-001"
            className={getInputClass(Boolean(errors.contractorCode), 'font-mono')}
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
          label="Contractor Name"
          htmlFor="con-name"
          error={errors.contractorName?.message}
          span2
        >
          <Input
            id="con-name"
            value={formData.contractorName || ''}
            aria-invalid={Boolean(errors.contractorName)}
            onChange={(e) =>
              handleFieldChange('contractorName', e.target.value)
            }
            onBlur={() => trigger('contractorName')}
            placeholder="e.g. Shree Sai Manpower Services"
            className={getInputClass(Boolean(errors.contractorName))}
          />
        </FormField>

        <FormField
          label="Contact Person"
          htmlFor="con-person"
          error={errors.contactPerson?.message}
        >
          <Input
            id="con-person"
            value={formData.contactPerson || ''}
            aria-invalid={Boolean(errors.contactPerson)}
            onChange={(e) => handleFieldChange('contactPerson', e.target.value)}
            onBlur={() => trigger('contactPerson')}
            placeholder="Contact person name"
            className={getInputClass(Boolean(errors.contactPerson))}
          />
        </FormField>

        <FormField
          label="Mobile Number"
          htmlFor="con-mobile"
          error={errors.mobile?.message}
        >
          <Input
            id="con-mobile"
            maxLength={10}
            inputMode="numeric"
            value={formData.mobile || ''}
            aria-invalid={Boolean(errors.mobile)}
            onChange={(e) =>
              handleFieldChange(
                'mobile',
                e.target.value.replace(/\D/g, '').slice(0, 10)
              )
            }
            onBlur={() => trigger('mobile')}
            placeholder="9876543210"
            className={getInputClass(Boolean(errors.mobile))}
          />
        </FormField>

        <FormField
          label="Email Address"
          htmlFor="con-email"
          error={errors.email?.message}
        >
          <Input
            id="con-email"
            type="email"
            value={formData.email || ''}
            aria-invalid={Boolean(errors.email)}
            onChange={(e) => handleFieldChange('email', e.target.value)}
            onBlur={() => trigger('email')}
            placeholder="contractor@example.com"
            className={getInputClass(Boolean(errors.email))}
          />
        </FormField>

        <FormField
          label="GST Number"
          htmlFor="con-gst"
          error={errors.gstNo?.message}
        >
          <Input
            id="con-gst"
            maxLength={15}
            value={formData.gstNo || ''}
            aria-invalid={Boolean(errors.gstNo)}
            onChange={(e) =>
              handleFieldChange(
                'gstNo',
                e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
              )
            }
            onBlur={() => trigger('gstNo')}
            placeholder="24AABCS1429B1Z5"
            className={getInputClass(
              Boolean(errors.gstNo),
              'font-mono uppercase'
            )}
          />
        </FormField>

        <FormField
          label="Address"
          htmlFor="con-addr"
          error={errors.address?.message}
          span2
        >
          <Input
            id="con-addr"
            value={formData.address || ''}
            aria-invalid={Boolean(errors.address)}
            onChange={(e) => handleFieldChange('address', e.target.value)}
            onBlur={() => trigger('address')}
            placeholder="Office or GIDC address"
            className={getInputClass(Boolean(errors.address))}
          />
        </FormField>
      </form>
    </Modal>
  );
}
