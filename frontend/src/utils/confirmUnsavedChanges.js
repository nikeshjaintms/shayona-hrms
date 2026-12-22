import { confirmDialog } from '@/utils/confirmDialog';

export async function confirmDiscardChanges(
  hasUnsavedChanges,
  message = 'You have unsaved changes. Discard them and close?'
) {
  if (!hasUnsavedChanges) return true;
  return confirmDialog({
    title: 'Unsaved Changes',
    message,
    confirmLabel: 'Discard & Close',
    cancelLabel: 'Keep Editing',
    variant: 'danger',
  });
}
