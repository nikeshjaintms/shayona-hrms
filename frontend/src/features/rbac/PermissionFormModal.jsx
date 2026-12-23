import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ACTION_LIST, SUBJECT_LIST } from '@/ability';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { confirmDiscardChanges } from '@/utils/confirmUnsavedChanges';
import { zodResolver } from '@/utils/zodResolver';
import { permissionSchema, toPermissionPayload } from './rbacSchema';

export function PermissionFormModal({
  open,
  isEditing,
  initialData,
  actionOptions = ACTION_LIST,
  subjectOptions = SUBJECT_LIST,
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
    resolver: zodResolver(permissionSchema),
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
    onSubmit(toPermissionPayload(validData));
  });

  return (
    <Modal
      open={open}
      onClose={handleRequestClose}
      title={isEditing ? 'Edit Permission' : 'Add Permission'}
      subtitle="Define a CASL rule with optional fields, conditions, or deny (inverted) flag."
      titleId="permission-form-modal-title"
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
            form="permission-form"
            size="sm"
            disabled={isSaving}
          >
            {isSaving ? 'Saving...' : 'Save Permission'}
          </Button>
        </>
      }
    >
      <form
        id="permission-form"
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
            htmlFor="perm-action"
            className="text-xs font-semibold text-foreground"
          >
            Action <span className="text-brand-magenta">*</span>
          </label>
          <Input
            id="perm-action"
            list="rbac-action-suggestions"
            value={formData.action || ''}
            aria-invalid={Boolean(errors.action)}
            onChange={(e) => handleFieldChange('action', e.target.value)}
            onBlur={() => trigger('action')}
            placeholder="e.g. read, create, manage"
            className={errors.action ? 'border-brand-magenta' : ''}
          />
          <datalist id="rbac-action-suggestions">
            {actionOptions.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
          {errors.action && (
            <p role="alert" className="text-xs text-brand-magenta">
              {errors.action.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="perm-subject"
            className="text-xs font-semibold text-foreground"
          >
            Subject <span className="text-brand-magenta">*</span>
          </label>
          <Input
            id="perm-subject"
            list="rbac-subject-suggestions"
            value={formData.subject || ''}
            aria-invalid={Boolean(errors.subject)}
            onChange={(e) => handleFieldChange('subject', e.target.value)}
            onBlur={() => trigger('subject')}
            placeholder="e.g. Department, Employee"
            className={errors.subject ? 'border-brand-magenta' : ''}
          />
          <datalist id="rbac-subject-suggestions">
            {subjectOptions.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
          {errors.subject && (
            <p role="alert" className="text-xs text-brand-magenta">
              {errors.subject.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="perm-effect"
            className="text-xs font-semibold text-foreground"
          >
            Rule Effect
          </label>
          <select
            id="perm-effect"
            value={formData.inverted ? 'deny' : 'allow'}
            onChange={(e) =>
              handleFieldChange('inverted', e.target.value === 'deny')
            }
            className="flex h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground"
          >
            <option value="allow">Allow (can)</option>
            <option value="deny">Deny (cannot)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="perm-fields"
            className="text-xs font-semibold text-foreground"
          >
            Fields (Optional)
          </label>
          <Input
            id="perm-fields"
            value={formData.fieldsText || ''}
            onChange={(e) => handleFieldChange('fieldsText', e.target.value)}
            placeholder="e.g. name, email"
          />
          <p className="text-[11px] text-muted-foreground">
            Comma-separated. Leave blank for all fields.
          </p>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="perm-description"
            className="text-xs font-semibold text-foreground"
          >
            Description
          </label>
          <Input
            id="perm-description"
            value={formData.description || ''}
            onChange={(e) => handleFieldChange('description', e.target.value)}
            placeholder="e.g. Read department master records"
          />
          {errors.description && (
            <p role="alert" className="text-xs text-brand-magenta">
              {errors.description.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="perm-conditions"
            className="text-xs font-semibold text-foreground"
          >
            Conditions JSON (Optional)
          </label>
          <textarea
            id="perm-conditions"
            rows={3}
            value={formData.conditionsText || ''}
            aria-invalid={Boolean(errors.conditionsText)}
            onChange={(e) =>
              handleFieldChange('conditionsText', e.target.value)
            }
            onBlur={() => trigger('conditionsText')}
            placeholder={'{\n  "department": "{{user.department}}"\n}'}
            className={`flex w-full rounded-lg border bg-card px-3 py-2 font-mono text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 ${
              errors.conditionsText
                ? 'border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20'
                : 'border-input focus-visible:border-ring focus-visible:ring-ring/20'
            }`}
          />
          {errors.conditionsText && (
            <p role="alert" className="text-xs text-brand-magenta">
              {errors.conditionsText.message}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}
