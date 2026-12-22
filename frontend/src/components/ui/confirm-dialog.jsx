import { useSyncExternalStore } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AlertTriangle, HelpCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';
import {
  getActiveConfirmDialog,
  settleActiveConfirmDialog,
  subscribeConfirmDialog,
} from '@/utils/confirmDialog';

export function ConfirmDialogHost() {
  const current = useSyncExternalStore(
    subscribeConfirmDialog,
    getActiveConfirmDialog,
    () => null
  );

  const isDanger = current?.variant === 'danger';

  return (
    <DialogPrimitive.Root
      modal
      open={Boolean(current)}
      onOpenChange={(isOpen) => {
        if (!isOpen) settleActiveConfirmDialog(false);
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-xs" />
        <DialogPrimitive.Content
          role="alertdialog"
          aria-labelledby="global-confirm-dialog-title"
          aria-describedby="global-confirm-dialog-message"
          className="fixed top-1/2 left-1/2 z-[70] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card shadow-2xl outline-none"
        >
          <div className="flex items-start justify-between gap-3 rounded-t-2xl border-b border-border bg-[#f8fcfe] px-5 py-4">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                  isDanger
                    ? 'border-brand-magenta/25 bg-brand-magenta/10 text-brand-magenta'
                    : 'border-primary/25 bg-primary/10 text-primary'
                )}
              >
                {isDanger ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <HelpCircle className="h-5 w-5" />
                )}
              </div>
              <DialogPrimitive.Title
                id="global-confirm-dialog-title"
                className="text-base font-bold text-foreground"
              >
                {current?.title}
              </DialogPrimitive.Title>
            </div>

            <button
              type="button"
              aria-label="Close confirmation dialog"
              onClick={() => settleActiveConfirmDialog(false)}
              className="cursor-pointer rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="px-5 py-4">
            <DialogPrimitive.Description
              id="global-confirm-dialog-message"
              className="text-sm leading-relaxed text-muted-foreground"
            >
              {current?.message}
            </DialogPrimitive.Description>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 rounded-b-2xl border-t border-border bg-[#f8fcfe] px-5 py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => settleActiveConfirmDialog(false)}
            >
              {current?.cancelLabel || 'Cancel'}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => settleActiveConfirmDialog(true)}
              className={
                isDanger
                  ? 'bg-brand-magenta text-white hover:bg-brand-magenta/90'
                  : undefined
              }
            >
              {current?.confirmLabel || 'Confirm'}
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
