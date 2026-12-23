import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { cn } from '@/utils/cn';
import {
  changeLockerDocumentPassword,
  sendLockerChangePasswordOtp,
} from './lockerApi';
import { changePasswordSchema } from './lockerSchema';
import { PasswordStrengthChecklist } from './PasswordStrengthChecklist';

const INITIAL_FORM = {
  currentPassword: '',
  newPassword: '',
  confirmNewPassword: '',
  otp: '',
};

const ERROR_INPUT_CLASS =
  'border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20';

function getFieldErrors(zodError) {
  const map = {};
  for (const issue of zodError.issues) {
    const key = String(issue.path[0] || '');
    if (key && !map[key]) {
      map[key] = issue.message;
    }
  }
  return map;
}

export function ChangePasswordModal({ open, doc, onClose, onSuccess }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);

  const requiresOtp = Boolean(doc?.emailVerified);

  const resetAndClose = () => {
    setForm(INITIAL_FORM);
    setShowPasswords(false);
    setFieldErrors({});
    setError('');
    setIsSaving(false);
    setOtpSent(false);
    setIsSendingOtp(false);
    onClose?.();
  };

  const handleSendOtp = async () => {
    if (!doc) return;
    setError('');
    setIsSendingOtp(true);
    try {
      const res = await sendLockerChangePasswordOtp({ id: doc.id });
      setOtpSent(true);
      toast.success(
        res.message || `OTP sent to ${doc.ownerEmailMasked || 'your email'}.`
      );
    } catch (err) {
      setError(err?.message || 'Unable to send OTP.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!doc) return;
    setError('');

    const parsed = changePasswordSchema.safeParse(form);
    const nextErrors = parsed.success ? {} : getFieldErrors(parsed.error);
    if (requiresOtp && !/^[A-Za-z0-9]{6}$/.test(String(form.otp || '').trim())) {
      nextErrors.otp = 'Enter the 6-character code sent to your email.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setIsSaving(true);
    try {
      await changeLockerDocumentPassword({
        id: doc.id,
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        otp: parsed.data.otp,
      });
      toast.success(`Password rotated for "${doc.title}".`);
      onSuccess?.();
      resetAndClose();
    } catch (err) {
      if (err?.status === 401 || /incorrect password/i.test(err?.message || '')) {
        setForm((prev) => ({ ...prev, currentPassword: '' }));
      }
      setError(err?.message || 'Unable to change document password.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open={open && Boolean(doc)}
      onClose={resetAndClose}
      title="Change Document Password"
      subtitle={
        doc
          ? `Re-encrypts "${doc.title}" with a brand-new key and deletes the old encrypted file.`
          : ''
      }
      titleId="locker-change-password-title"
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={resetAndClose}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="locker-change-password-form"
            disabled={isSaving}
          >
            <KeyRound className="h-4 w-4" />
            {isSaving ? 'Re-encrypting...' : 'Update Password'}
          </Button>
        </>
      }
    >
      <form
        id="locker-change-password-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 p-5"
      >
        <AlertBanner
          type="error"
          message={error}
          onDismiss={() => setError('')}
        />

        <div className="space-y-1.5">
          <label
            htmlFor="locker-current-pass"
            className="text-xs font-semibold text-foreground"
          >
            Current Password <span className="text-brand-magenta">*</span>
          </label>
          <div className="relative">
            <Input
              id="locker-current-pass"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="current-password"
              value={form.currentPassword}
              aria-invalid={Boolean(fieldErrors.currentPassword)}
              onChange={(e) => updateField('currentPassword', e.target.value)}
              placeholder="Enter current password"
              className={cn(
                'pr-9',
                fieldErrors.currentPassword && ERROR_INPUT_CLASS
              )}
            />
            <button
              type="button"
              aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
              onClick={() => setShowPasswords((prev) => !prev)}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
            >
              {showPasswords ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {fieldErrors.currentPassword && (
            <p role="alert" className="text-xs text-brand-magenta">
              {fieldErrors.currentPassword}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="locker-new-pass"
            className="text-xs font-semibold text-foreground"
          >
            New Password <span className="text-brand-magenta">*</span>
          </label>
          <Input
            id="locker-new-pass"
            type={showPasswords ? 'text' : 'password'}
            autoComplete="new-password"
            value={form.newPassword}
            aria-invalid={Boolean(fieldErrors.newPassword)}
            onChange={(e) => updateField('newPassword', e.target.value)}
            placeholder="Min 12 strong characters"
            className={fieldErrors.newPassword ? ERROR_INPUT_CLASS : ''}
          />
          {fieldErrors.newPassword && (
            <p role="alert" className="text-xs text-brand-magenta">
              {fieldErrors.newPassword}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="locker-confirm-new-pass"
            className="text-xs font-semibold text-foreground"
          >
            Confirm New Password <span className="text-brand-magenta">*</span>
          </label>
          <Input
            id="locker-confirm-new-pass"
            type={showPasswords ? 'text' : 'password'}
            autoComplete="new-password"
            value={form.confirmNewPassword}
            aria-invalid={Boolean(fieldErrors.confirmNewPassword)}
            onChange={(e) => updateField('confirmNewPassword', e.target.value)}
            placeholder="Re-enter new password"
            className={fieldErrors.confirmNewPassword ? ERROR_INPUT_CLASS : ''}
          />
          {fieldErrors.confirmNewPassword && (
            <p role="alert" className="text-xs text-brand-magenta">
              {fieldErrors.confirmNewPassword}
            </p>
          )}
        </div>

        <PasswordStrengthChecklist password={form.newPassword} />

        {requiresOtp && (
          <div className="space-y-2 rounded-xl border border-primary/25 bg-primary/5 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Mail className="h-3.5 w-3.5 text-primary" />
                <span>
                  Email OTP ({doc?.ownerEmailMasked || 'verified email'})
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSendOtp}
                disabled={isSendingOtp}
                className="h-7 text-xs"
              >
                {isSendingOtp
                  ? 'Sending...'
                  : otpSent
                    ? 'Resend OTP'
                    : 'Send OTP'}
              </Button>
            </div>
            <Input
              id="locker-change-pass-otp"
              autoComplete="off"
              spellCheck={false}
              maxLength={6}
              value={form.otp}
              aria-invalid={Boolean(fieldErrors.otp)}
              onPaste={(e) => e.preventDefault()}
              onCopy={(e) => e.preventDefault()}
              onCut={(e) => e.preventDefault()}
              onDrop={(e) => e.preventDefault()}
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => {
                if (
                  (e.ctrlKey || e.metaKey) &&
                  ['v', 'c', 'x'].includes(e.key.toLowerCase())
                ) {
                  e.preventDefault();
                }
              }}
              onChange={(e) =>
                updateField(
                  'otp',
                  e.target.value
                    .replace(/[^A-Za-z0-9]/g, '')
                    .toUpperCase()
                    .slice(0, 6)
                )
              }
              placeholder="6-char code"
              className={cn(
                'font-mono uppercase tracking-widest select-none',
                fieldErrors.otp && ERROR_INPUT_CLASS
              )}
            />
            <p className="text-[11px] text-muted-foreground">
              Type the code manually (copy/paste is disabled).
            </p>
            {fieldErrors.otp && (
              <p role="alert" className="text-xs text-brand-magenta">
                {fieldErrors.otp}
              </p>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
