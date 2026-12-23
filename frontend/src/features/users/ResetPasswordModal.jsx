import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { zodResolver } from '@/utils/zodResolver';
import { resetPasswordSchema } from './userSchema';

export function ResetPasswordModal({
  open,
  user,
  isSaving,
  serverError,
  onClearServerError,
  onSubmit,
  onClose,
}) {
  const {
    control,
    setValue,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: { newPassword: '', confirmPassword: '' },
    resolver: zodResolver(resetPasswordSchema),
  });

  useEffect(() => {
    if (open) {
      reset({ newPassword: '', confirmPassword: '' });
    }
  }, [open, reset]);

  const formData = useWatch({ control });

  const handleFieldChange = (field, value) => {
    setValue(field, value, {
      shouldDirty: true,
      shouldValidate: Boolean(errors[field]),
    });
    onClearServerError?.();
  };

  const handleFormSubmit = handleSubmit((validData) => {
    onSubmit(validData.newPassword);
  });

  return (
    <Modal
      open={open && Boolean(user)}
      onClose={isSaving ? undefined : onClose}
      title="Reset Password"
      subtitle={`Set a new password for ${user?.name || ''}. Active sessions will be signed out.`}
      titleId="reset-user-password-title"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="reset-user-password-form"
            size="sm"
            disabled={isSaving}
          >
            {isSaving ? 'Resetting...' : 'Reset Password'}
          </Button>
        </>
      }
    >
      <form
        id="reset-user-password-form"
        onSubmit={handleFormSubmit}
        noValidate
        autoComplete="off"
        className="space-y-4 p-5"
      >
        {serverError && (
          <AlertBanner type="error" message={serverError} className="text-xs" />
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="reset-new-password"
            className="text-xs font-semibold text-foreground"
          >
            New Password <span className="text-brand-magenta">*</span>
          </label>
          <Input
            id="reset-new-password"
            name="reset_new_password"
            type="password"
            autoComplete="new-password"
            data-lpignore="true"
            data-1p-ignore="true"
            value={formData.newPassword || ''}
            onChange={(e) => handleFieldChange('newPassword', e.target.value)}
            placeholder="Minimum 8 characters"
            className={errors.newPassword ? 'border-brand-magenta' : ''}
          />
          {errors.newPassword && (
            <p role="alert" className="text-xs text-brand-magenta">
              {errors.newPassword.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="reset-confirm-password"
            className="text-xs font-semibold text-foreground"
          >
            Confirm Password <span className="text-brand-magenta">*</span>
          </label>
          <Input
            id="reset-confirm-password"
            name="reset_confirm_password"
            type="password"
            autoComplete="new-password"
            data-lpignore="true"
            data-1p-ignore="true"
            value={formData.confirmPassword || ''}
            onChange={(e) =>
              handleFieldChange('confirmPassword', e.target.value)
            }
            placeholder="Re-enter new password"
            className={errors.confirmPassword ? 'border-brand-magenta' : ''}
          />
          {errors.confirmPassword && (
            <p role="alert" className="text-xs text-brand-magenta">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}
