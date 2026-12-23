import { act, fireEvent, render, screen } from '@testing-library/react';
import { ConfirmDialogHost } from '@/components/ui/confirm-dialog';
import { confirmDialog } from '@/utils/confirmDialog';
import { confirmDiscardChanges } from '@/utils/confirmUnsavedChanges';

describe('ConfirmDialogHost', () => {
  it('resolves true when clicking confirm and false when clicking cancel', async () => {
    render(<ConfirmDialogHost />);

    let cancelPromise;
    await act(async () => {
      cancelPromise = confirmDiscardChanges(true);
    });
    expect(await screen.findByText('Unsaved Changes')).toBeInTheDocument();
    expect(
      screen.getByText('You have unsaved changes. Discard them and close?')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Keep Editing' }));
    await expect(cancelPromise).resolves.toBe(false);

    let okPromise;
    await act(async () => {
      okPromise = confirmDialog({
        title: 'Delete Contractor',
        message: 'Delete contractor "CON-001"?',
        confirmLabel: 'Delete',
        variant: 'danger',
      });
    });
    expect(await screen.findByText('Delete Contractor')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await expect(okPromise).resolves.toBe(true);
  });
});
