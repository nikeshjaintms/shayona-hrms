import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { confirmDiscardChanges } from '@/utils/confirmUnsavedChanges';
import { zodResolver } from '@/utils/zodResolver';
import { roleSchema } from './rbacSchema';

export function RoleFormModal({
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
    resolver: zodResolver(roleSchema),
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
      title={isEditing ? 'Edit Role' : 'Add Role'}
      subtitle="Create a role key and assign permissions and users manually."
      titleId="role-form-modal-title"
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
          <Button type="submit" form="role-form" size="sm" disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save Role'}
          </Button>
        </>
      }
    >
      <form
        id="role-form"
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

        <div className="space-y-1.5">
          <label
            htmlFor="role-name"
            className="text-xs font-semibold text-foreground"
          >
            Role Key <span className="text-brand-magenta">*</span>
          </label>
          <Input
            id="role-name"
            value={formData.name || ''}
            aria-invalid={Boolean(errors.name)}
            onChange={(e) =>
              handleFieldChange('name', e.target.value.toLowerCase())
            }
            onBlur={() => trigger('name')}
            placeholder="e.g. dept_manager"
            className={`font-mono ${
              errors.name
                ? 'border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20'
                : ''
            }`.trim()}
          />
          {errors.name && (
            <p role="alert" className="text-xs text-brand-magenta">
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="role-status"
            className="text-xs font-semibold text-foreground"
          >
            Status
          </label>
          <select
            id="role-status"
            value={formData.isActive === false ? 'inactive' : 'active'}
            onChange={(e) =>
              handleFieldChange('isActive', e.target.value === 'active')
            }
            className="flex h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground"
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="role-display-name"
            className="text-xs font-semibold text-foreground"
          >
            Display Name
          </label>
          <Input
            id="role-display-name"
            value={formData.displayName || ''}
            aria-invalid={Boolean(errors.displayName)}
            onChange={(e) => handleFieldChange('displayName', e.target.value)}
            onBlur={() => trigger('displayName')}
            placeholder="e.g. Department Manager"
          />
          {errors.displayName && (
            <p role="alert" className="text-xs text-brand-magenta">
              {errors.displayName.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="role-description"
            className="text-xs font-semibold text-foreground"
          >
            Description
          </label>
          <textarea
            id="role-description"
            rows={2}
            value={formData.description || ''}
            onChange={(e) => handleFieldChange('description', e.target.value)}
            onBlur={() => trigger('description')}
            placeholder="Optional summary of what this role is intended for..."
            className="flex w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
          />
          {errors.description && (
            <p role="alert" className="text-xs text-brand-magenta">
              {errors.description.message}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}
