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
            'fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card shadow-xl outline-none',
            maxWidthClass
          )}
        >
          <div className="flex items-center justify-between rounded-t-2xl border-b border-border bg-[#f8fcfe] px-5 py-3.5">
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

          <div>{children}</div>

          {footer && (
            <div className="flex flex-wrap items-center justify-end gap-2 rounded-b-2xl border-t border-border bg-[#f8fcfe] px-5 py-3">
              {footer}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
