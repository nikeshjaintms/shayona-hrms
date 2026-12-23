import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';

export function Modal({
  open,
  title,
  subtitle,
  titleId = 'modal-dialog-title',
  onClose,
  maxWidthClass = 'max-w-lg',
  footer,
  children,
}) {
  return (
    <DialogPrimitive.Root
      modal
      open={Boolean(open)}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose?.();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs" />
        <DialogPrimitive.Content
          aria-labelledby={titleId}
          className={cn(
            'fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl outline-none sm:max-h-[calc(100dvh-2.5rem)] sm:w-[calc(100%-2rem)]',
            maxWidthClass
          )}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 rounded-t-2xl border-b border-border bg-[#f8fcfe] px-4 py-3 sm:px-5 sm:py-3.5">
            <div>
              <DialogPrimitive.Title
                id={titleId}
                className="text-base font-bold text-foreground"
              >
                {title}
              </DialogPrimitive.Title>
              {subtitle ? (
                <DialogPrimitive.Description className="text-xs text-muted-foreground">
                  {subtitle}
                </DialogPrimitive.Description>
              ) : (
                <DialogPrimitive.Description className="sr-only">
                  {title}
                </DialogPrimitive.Description>
              )}
            </div>

            <DialogPrimitive.Close
              type="button"
              aria-label="Close modal"
              className="cursor-pointer rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>

          {footer && (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 rounded-b-2xl border-t border-border bg-[#f8fcfe] px-4 py-3 sm:px-5">
              {footer}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
