import { useState } from 'react';
import { Eye, EyeOff, ShieldAlert, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { deleteLockerDocumentWithPassword } from './lockerApi';
import { formatFileSize, unlockDocumentSchema } from './lockerSchema';

export function DeleteDocumentModal({ open, doc, onClose, onSuccess }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');

  const resetAndClose = () => {
    setPassword('');
    setShowPassword(false);
    setFieldError('');
    setError('');
    setIsDeleting(false);
    onClose?.();
  };

  const handleSubmit = async (e) => {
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

    setIsDeleting(true);
    try {
      await deleteLockerDocumentWithPassword({
        id: doc.id,
        password: parsed.data.password,
      });
      toast.success(`Deleted "${doc.title}".`);
      setPassword('');
      onSuccess?.();
      resetAndClose();
    } catch (err) {
      setPassword('');
      setError(err?.message || 'Invalid password or unable to delete document.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Modal
      open={open && Boolean(doc)}
      onClose={resetAndClose}
      title="Delete Encrypted Document"
      subtitle={
        doc
          ? `${doc.originalFilename} · ${formatFileSize(doc.fileSizeBytes)}`
          : ''
      }
      titleId="locker-delete-title"
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={resetAndClose}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="locker-delete-form"
            disabled={isDeleting}
            className="bg-brand-magenta text-white hover:bg-brand-magenta/90"
          >
            <Trash2 className="h-4 w-4" />
            {isDeleting ? 'Deleting...' : 'Delete Permanently'}
          </Button>
        </>
      }
    >
      <form
        id="locker-delete-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 p-5"
      >
        <AlertBanner
          type="error"
          message={error}
          onDismiss={() => setError('')}
        />

        <div className="flex items-start gap-2 rounded-xl border border-brand-magenta/30 bg-brand-magenta/10 px-3.5 py-2.5 text-xs text-brand-magenta">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            This permanently deletes <strong>{doc?.title}</strong> and its
            encrypted file. Its audit history will remain intact.
          </p>
        </div>

        {doc?.passwordHint && (
          <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <strong className="text-foreground">Hint:</strong>{' '}
            {doc.passwordHint}
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="locker-delete-password"
            className="text-xs font-semibold text-foreground"
          >
            Confirm with Document Password
          </label>
          <div className="relative">
            <Input
              id="locker-delete-password"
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
              placeholder="Enter document password to delete"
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
      </form>
    </Modal>
  );
}
