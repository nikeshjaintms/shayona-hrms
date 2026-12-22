import { useState } from 'react';
import { Save } from 'lucide-react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { editMetadataSchema } from './lockerSchema';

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

export function EditMetadataModal({
  open,
  doc,
  isSaving,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState({
    title: doc?.title || '',
    passwordHint: doc?.passwordHint || '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');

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

    const parsed = editMetadataSchema.safeParse(form);
    if (!parsed.success) {
      setFieldErrors(getFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    try {
      await onSubmit({ id: doc.id, ...parsed.data });
      onClose?.();
    } catch (err) {
      setError(
        err?.data?.message || err?.message || 'Unable to update document.'
      );
    }
  };

  return (
    <Modal
      open={open && Boolean(doc)}
      onClose={onClose}
      title="Edit Document Details"
      subtitle="Updates title or hint without re-encrypting the file."
      titleId="locker-edit-title"
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button type="submit" form="locker-edit-form" disabled={isSaving}>
            <Save className="h-4 w-4" />
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </>
      }
    >
      <form
        id="locker-edit-form"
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
            htmlFor="locker-edit-doc-title"
            className="text-xs font-semibold text-foreground"
          >
            Document Title <span className="text-brand-magenta">*</span>
          </label>
          <Input
            id="locker-edit-doc-title"
            value={form.title}
            aria-invalid={Boolean(fieldErrors.title)}
            onChange={(e) => updateField('title', e.target.value)}
            maxLength={180}
            className={fieldErrors.title ? ERROR_INPUT_CLASS : ''}
          />
          {fieldErrors.title && (
            <p role="alert" className="text-xs text-brand-magenta">
              {fieldErrors.title}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="locker-edit-hint"
            className="text-xs font-semibold text-foreground"
          >
            Password Hint{' '}
            <span className="text-muted-foreground">(optional)</span>
          </label>
          <Input
            id="locker-edit-hint"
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
      </form>
    </Modal>
  );
}
