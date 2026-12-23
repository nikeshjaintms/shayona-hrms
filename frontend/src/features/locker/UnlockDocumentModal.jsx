import { useEffect, useState } from 'react';
import { Download, Eye, EyeOff, LockOpen } from 'lucide-react';
import { toast } from 'sonner';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import {
  resendLockerRecoveryEmail,
  unlockLockerDocument,
} from './lockerApi';
import {
  formatFileSize,
  isPreviewableMimeType,
  unlockDocumentSchema,
} from './lockerSchema';

export function UnlockDocumentModal({
  open,
  doc,
  initialAction = 'preview',
  onClose,
}) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [isResendingRecovery, setIsResendingRecovery] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [previewState, setPreviewState] = useState(null);

  const revokePreview = (state) => {
    if (state?.objectUrl) {
      URL.revokeObjectURL(state.objectUrl);
    }
  };

  useEffect(() => {
    return () => {
      revokePreview(previewState);
    };
  }, [previewState]);

  const clearAndClose = () => {
    revokePreview(previewState);
    setPreviewState(null);
    setPassword('');
    setShowPassword(false);
    setFieldError('');
    setError('');
    setIsUnlocking(false);
    onClose?.();
  };

  const triggerDownload = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || doc?.originalFilename || 'document';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (!doc) return;
    setError('');

    const parsed = unlockDocumentSchema.safeParse({ password });
    if (!parsed.success) {
      setFieldError(
        parsed.error.issues[0]?.message || 'Document password is required.'
      );
      return;
    }

    setFieldError('');

    setIsUnlocking(true);
    try {
      const wantsPreview =
        initialAction === 'preview' && isPreviewableMimeType(doc.mimeType);

      const result = await unlockLockerDocument({
        id: doc.id,
        password: parsed.data.password,
        disposition: wantsPreview ? 'inline' : 'attachment',
      });

      // Clear password from React state immediately after unlock succeeds
      setPassword('');

      if (!wantsPreview) {
        triggerDownload(result.blob, result.filename || doc.originalFilename);
        toast.success(`Downloaded "${doc.title}".`);
        clearAndClose();
        return;
      }

      if (result.mimeType.startsWith('text/')) {
        const textContent = await result.blob.text();
        setPreviewState({
          kind: 'text',
          textContent,
          blob: result.blob,
          filename: result.filename || doc.originalFilename,
        });
      } else {
        const objectUrl = URL.createObjectURL(result.blob);
        setPreviewState({
          kind: result.mimeType.startsWith('image/') ? 'image' : 'pdf',
          objectUrl,
          blob: result.blob,
          filename: result.filename || doc.originalFilename,
        });
      }
    } catch (err) {
      setPassword('');
      setError(err?.message || 'Invalid password or corrupted document.');
    } finally {
      setIsUnlocking(false);
    }
  };

  const handleResendRecovery = async () => {
    if (!doc) return;
    setIsResendingRecovery(true);
    try {
      const res = await resendLockerRecoveryEmail({ id: doc.id });
      toast.success(
        res.message || 'Recovery password sent to your verified email.'
      );
    } catch (err) {
      setError(err?.message || 'Unable to resend recovery email.');
    } finally {
      setIsResendingRecovery(false);
    }
  };

  return (
    <Modal
      open={open && Boolean(doc)}
      onClose={clearAndClose}
      title={previewState ? doc?.title || 'Document Preview' : 'Unlock Document'}
      subtitle={
        doc
          ? `${doc.originalFilename} · ${formatFileSize(doc.fileSizeBytes)}`
          : ''
      }
      titleId="locker-unlock-title"
      maxWidthClass={previewState ? 'max-w-3xl' : 'max-w-md'}
      footer={
        previewState ? (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                triggerDownload(previewState.blob, previewState.filename)
              }
            >
              <Download className="h-4 w-4" />
              Download Decrypted Copy
            </Button>
            <Button type="button" onClick={clearAndClose}>
              Lock & Close
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={clearAndClose}
              disabled={isUnlocking}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="locker-unlock-form"
              disabled={isUnlocking}
            >
              <LockOpen className="h-4 w-4" />
              {isUnlocking
                ? 'Decrypting...'
                : initialAction === 'preview' &&
                    isPreviewableMimeType(doc?.mimeType)
                  ? 'Unlock & Preview'
                  : 'Unlock & Download'}
            </Button>
          </>
        )
      }
    >
      {previewState ? (
        <div className="max-h-[70vh] overflow-auto bg-muted/20 p-4">
          {previewState.kind === 'image' && (
            <img
              src={previewState.objectUrl}
              alt={doc?.title || 'Decrypted document preview'}
              className="mx-auto max-h-[62vh] rounded-lg border border-border object-contain shadow-xs"
            />
          )}
          {previewState.kind === 'pdf' && (
            <iframe
              src={previewState.objectUrl}
              title={doc?.title || 'PDF preview'}
              className="h-[62vh] w-full rounded-lg border border-border bg-white"
            />
          )}
          {previewState.kind === 'text' && (
            <pre className="whitespace-pre-wrap break-words rounded-lg border border-border bg-card p-4 font-mono text-xs text-foreground">
              {previewState.textContent}
            </pre>
          )}
        </div>
      ) : (
        <form
          id="locker-unlock-form"
          onSubmit={handleUnlock}
          noValidate
          className="space-y-4 p-5"
        >
          <AlertBanner
            type="error"
            message={error}
            onDismiss={() => setError('')}
          />

          {doc?.recoveryPending && doc?.emailVerified && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-xs text-foreground">
              <span>
                Enter the recovery password sent to{' '}
                <strong>{doc.ownerEmailMasked}</strong>.
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResendRecovery}
                disabled={isResendingRecovery}
                className="h-7 text-xs"
              >
                {isResendingRecovery ? 'Sending...' : 'Resend Email'}
              </Button>
            </div>
          )}

          {doc?.passwordHint && (
            <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              <strong className="text-foreground">Hint:</strong>{' '}
              {doc.passwordHint}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="locker-unlock-password"
              className="text-xs font-semibold text-foreground"
            >
              Enter Document Password
            </label>
            <div className="relative">
              <Input
                id="locker-unlock-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                autoFocus
                value={password}
                aria-invalid={Boolean(fieldError)}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldError) setFieldError('');
                  if (error) setError('');
                }}
                placeholder="Password used when uploading"
                className={
                  fieldError
                    ? 'pr-9 border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20'
                    : 'pr-9'
                }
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
            {fieldError && (
              <p role="alert" className="text-xs text-brand-magenta">
                {fieldError}
              </p>
            )}
          </div>

          <p className="text-[11px] text-muted-foreground">
            Every unlock and failed attempt is recorded in the tamper-evident
            audit log.
          </p>
        </form>
      )}
    </Modal>
  );
}
