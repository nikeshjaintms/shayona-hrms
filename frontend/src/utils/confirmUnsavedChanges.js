export function confirmDiscardChanges(
  hasUnsavedChanges,
  message = 'You have unsaved changes. Discard them and close?'
) {
  if (!hasUnsavedChanges) return true;
  return window.confirm(message);
}
