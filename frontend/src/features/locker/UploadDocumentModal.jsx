import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileUp,
  Lock,
  Mail,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { cn } from '@/utils/cn';
import { sendLockerUploadOtp, verifyLockerUploadOtp } from './lockerApi';
import { PasswordStrengthChecklist } from './PasswordStrengthChecklist';
import {
  ALLOWED_LOCKER_EXTENSIONS,
  ALLOWED_LOCKER_MIME_TYPES,
  MAX_LOCKER_FILE_BYTES,
  formatFileSize,
  uploadDocumentSchema,
} from './lockerSchema';

const INITIAL_FORM = {
  title: '',
  ownerEmail: '',
  password: '',
  confirmPassword: '',
  passwordHint: '',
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

export function UploadDocumentModal({ open, isUploading, onClose, onSubmit }) {
  const fileInputRef = useRef(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [selectedFile, setSelectedFile] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [verificationToken, setVerificationToken] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');

  const isEmailVerified =
    Boolean(verificationToken) &&
    verifiedEmail === form.ownerEmail.trim().toLowerCase();

  const resetAndClose = () => {
    setForm(INITIAL_FORM);
    setSelectedFile(null);
    setShowPassword(false);
    setFieldErrors({});
    setServerError('');
    setOtpInput('');
    setOtpSent(false);
    setIsSendingOtp(false);
    setIsVerifyingOtp(false);
    setVerificationToken('');
    setVerifiedEmail('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClose?.();
  };

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (field === 'ownerEmail') {
      const cleanNext = String(value || '').trim().toLowerCase();
      if (cleanNext !== verifiedEmail) {
        setVerificationToken('');
        setVerifiedEmail('');
        setOtpSent(false);
        setOtpInput('');
      }
    }
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setServerError('');
  };

  const handleSendOtp = async () => {
    setServerError('');
    const cleanEmail = form.ownerEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFieldErrors((prev) => ({
        ...prev,
        ownerEmail: 'Enter a valid email address first.',
      }));
      return;
    }

    setIsSendingOtp(true);
    try {
      const res = await sendLockerUploadOtp({ email: cleanEmail });
      setOtpSent(true);
      toast.success(res.message || `OTP sent to ${cleanEmail}`);
    } catch (err) {
      setServerError(err?.message || 'Unable to send OTP.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setServerError('');
    const cleanEmail = form.ownerEmail.trim().toLowerCase();
    const cleanOtp = otpInput.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(cleanOtp)) {
      setFieldErrors((prev) => ({
        ...prev,
        otp: 'Enter the 6-character code sent to your email.',
      }));
      return;
    }

    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.otp;
      return next;
    });

    setIsVerifyingOtp(true);
    try {
      const res = await verifyLockerUploadOtp({
        email: cleanEmail,
        otp: cleanOtp,
      });
      setVerificationToken(res.emailVerificationToken);
      setVerifiedEmail(cleanEmail);
      setOtpInput('');
      toast.success('Email verified with OTP.');
    } catch (err) {
      setFieldErrors((prev) => ({
        ...prev,
        otp: err?.message || 'Invalid OTP.',
      }));
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleFileChange = (e) => {
    setServerError('');
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_LOCKER_FILE_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        file: 'Document file must be 10 MB or smaller.',
      }));
      setSelectedFile(null);
      e.target.value = '';
      return;
    }

    if (file.type && !ALLOWED_LOCKER_MIME_TYPES.has(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        file: 'Unsupported file type. Allowed: PDF, JPG, PNG, WEBP, TXT, DOCX.',
      }));
      setSelectedFile(null);
      e.target.value = '';
      return;
    }

    setSelectedFile(file);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.file;
      if (!form.title.trim()) delete next.title;
      return next;
    });

    if (!form.title.trim()) {
      const baseName = file.name.replace(/\.[^/.]+$/, '').trim();
      setForm((prev) => ({ ...prev, title: baseName.slice(0, 180) }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const parsed = uploadDocumentSchema.safeParse(form);
    const nextErrors = parsed.success ? {} : getFieldErrors(parsed.error);

    if (!selectedFile) {
      nextErrors.file = 'Please select a document file to encrypt and upload.';
    }
    if (!nextErrors.ownerEmail && !isEmailVerified) {
      nextErrors.ownerEmail =
        'Please verify your email address using OTP before uploading.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});

    const formData = new FormData();
    formData.append('title', parsed.data.title);
    formData.append('ownerEmail', parsed.data.ownerEmail);
    formData.append('emailVerificationToken', verificationToken);
    formData.append('password', parsed.data.password);
    formData.append('passwordHint', parsed.data.passwordHint || '');
    formData.append('document', selectedFile);

    try {
      await onSubmit(formData);
      resetAndClose();
    } catch (err) {
      setServerError(
        err?.data?.message || err?.message || 'Unable to upload document.'
      );
    }
  };

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title="Upload Encrypted Document"
      subtitle="Files are encrypted with AES-256-GCM before being saved to private storage."
      titleId="locker-upload-title"
      maxWidthClass="max-w-xl"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={resetAndClose}
            disabled={isUploading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="locker-upload-form"
            disabled={isUploading}
          >
            <Lock className="h-4 w-4" />
            {isUploading ? 'Encrypting & Uploading...' : 'Encrypt & Upload'}
          </Button>
        </>
      }
    >
      <form
        id="locker-upload-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 p-5"
      >
        <AlertBanner
          type="error"
          message={serverError}
          onDismiss={() => setServerError('')}
        />

        <div className="space-y-1.5">
          <label
            htmlFor="locker-file-input"
            className="text-xs font-semibold text-foreground"
          >
            Document File <span className="text-brand-magenta">*</span>
          </label>
          <label
            htmlFor="locker-file-input"
            className={cn(
              'flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 text-sm transition-colors',
              fieldErrors.file
                ? 'border-brand-magenta bg-brand-magenta/5'
                : 'border-primary/40 bg-accent/30 hover:border-primary hover:bg-accent/50'
            )}
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileUp className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">
                  {selectedFile
                    ? selectedFile.name
                    : 'Choose PDF, image, TXT, or DOCX'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {selectedFile
                    ? formatFileSize(selectedFile.size)
                    : 'Maximum file size: 10 MB'}
                </p>
              </div>
            </div>
            <span className="shrink-0 text-xs font-semibold text-primary">
              Browse
            </span>
          </label>
          <input
            ref={fileInputRef}
            id="locker-file-input"
            type="file"
            accept={ALLOWED_LOCKER_EXTENSIONS}
            aria-invalid={Boolean(fieldErrors.file)}
            onChange={handleFileChange}
            className="sr-only"
          />
          {fieldErrors.file && (
            <p role="alert" className="text-xs text-brand-magenta">
              {fieldErrors.file}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="locker-title"
              className="text-xs font-semibold text-foreground"
            >
              Document Title <span className="text-brand-magenta">*</span>
            </label>
            <Input
              id="locker-title"
              value={form.title}
              aria-invalid={Boolean(fieldErrors.title)}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="e.g. Aadhaar Card - Aarav Mehta"
              maxLength={180}
              className={fieldErrors.title ? ERROR_INPUT_CLASS : ''}
            />
            {fieldErrors.title && (
              <p role="alert" className="text-xs text-brand-magenta">
                {fieldErrors.title}
              </p>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="locker-owner-email"
              className="text-xs font-semibold text-foreground"
            >
              Recovery Email ID <span className="text-brand-magenta">*</span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full min-w-0 sm:min-w-[200px] sm:flex-1">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="locker-owner-email"
                  type="email"
                  autoComplete="off"
                  value={form.ownerEmail}
                  aria-invalid={Boolean(fieldErrors.ownerEmail)}
                  onChange={(e) => updateField('ownerEmail', e.target.value)}
                  placeholder="name@example.com"
                  className={cn(
                    'pl-9',
                    fieldErrors.ownerEmail && ERROR_INPUT_CLASS
                  )}
                />
              </div>
              {isEmailVerified ? (
                <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-secondary/30 bg-secondary/10 px-3 text-xs font-semibold text-secondary">
                  <CheckCircle2 className="h-4 w-4" />
                  Verified
                </span>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSendOtp}
                  disabled={isSendingOtp}
                  className="h-9 shrink-0"
                >
                  {isSendingOtp
                    ? 'Sending...'
                    : otpSent
                      ? 'Resend OTP'
                      : 'Send OTP'}
                </Button>
              )}
            </div>
            {fieldErrors.ownerEmail && (
              <p role="alert" className="text-xs text-brand-magenta">
                {fieldErrors.ownerEmail}
              </p>
            )}

            {otpSent && !isEmailVerified && (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-primary/25 bg-primary/5 p-2.5">
                <Input
                  id="locker-email-otp"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={6}
                  value={otpInput}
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
                    setOtpInput(
                      e.target.value
                        .replace(/[^A-Za-z0-9]/g, '')
                        .toUpperCase()
                        .slice(0, 6)
                    )
                  }
                  placeholder="6-char code"
                  aria-label="Email verification OTP"
                  className={cn(
                    'h-8 w-44 font-mono uppercase tracking-widest select-none',
                    fieldErrors.otp && ERROR_INPUT_CLASS
                  )}
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleVerifyOtp}
                  disabled={isVerifyingOtp}
                  className="h-8 text-xs"
                >
                  {isVerifyingOtp ? 'Verifying...' : 'Verify OTP'}
                </Button>
                <p className="w-full text-[11px] text-muted-foreground">
                  Type the code manually (copy/paste is disabled).
                </p>
                {fieldErrors.otp && (
                  <p role="alert" className="w-full text-xs text-brand-magenta">
                    {fieldErrors.otp}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="locker-hint"
              className="text-xs font-semibold text-foreground"
            >
              Password Hint{' '}
              <span className="text-muted-foreground">(optional)</span>
            </label>
            <Input
              id="locker-hint"
              value={form.passwordHint}
              aria-invalid={Boolean(fieldErrors.passwordHint)}
              onChange={(e) => updateField('passwordHint', e.target.value)}
              placeholder="Reminder only (never the password)"
              maxLength={120}
              className={fieldErrors.passwordHint ? ERROR_INPUT_CLASS : ''}
            />
            {fieldErrors.passwordHint && (
              <p role="alert" className="text-xs text-brand-magenta">
                {fieldErrors.passwordHint}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="locker-password"
              className="text-xs font-semibold text-foreground"
            >
              Encryption Password <span className="text-brand-magenta">*</span>
            </label>
            <div className="relative">
              <Input
                id="locker-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.password}
                aria-invalid={Boolean(fieldErrors.password)}
                onChange={(e) => updateField('password', e.target.value)}
                placeholder="Min 12 strong characters"
                className={cn('pr-9', fieldErrors.password && ERROR_INPUT_CLASS)}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p role="alert" className="text-xs text-brand-magenta">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="locker-confirm-password"
              className="text-xs font-semibold text-foreground"
            >
              Confirm Password <span className="text-brand-magenta">*</span>
            </label>
            <Input
              id="locker-confirm-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.confirmPassword}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              onChange={(e) => updateField('confirmPassword', e.target.value)}
              placeholder="Re-enter password"
              className={fieldErrors.confirmPassword ? ERROR_INPUT_CLASS : ''}
            />
            {fieldErrors.confirmPassword && (
              <p role="alert" className="text-xs text-brand-magenta">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <PasswordStrengthChecklist password={form.password} />
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-brand-gold/40 bg-brand-gold/10 px-3.5 py-2.5 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            <strong>Keep this password safe.</strong> It is never stored in the
            database. If you forget it, this document cannot be decrypted.
          </p>
        </div>
      </form>
    </Modal>
  );
}
