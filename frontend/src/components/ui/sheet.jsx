import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;
export const SheetTitle = DialogPrimitive.Title;
export const SheetDescription = DialogPrimitive.Description;

export function SheetContent({
  className,
  children,
  side = 'left',
  ...props
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/35 backdrop-blur-[2px] transition-opacity" />
      <DialogPrimitive.Content
        className={cn(
          'fixed z-50 flex flex-col bg-sidebar shadow-xl transition-transform duration-200 outline-none',
          side === 'left' &&
            'inset-y-0 left-0 h-full w-68 border-r border-sidebar-border',
          side === 'right' &&
            'inset-y-0 right-0 h-full w-68 border-l border-sidebar-border',
          className
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          aria-label="Close navigation menu"
          className="absolute top-5 right-3 inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-primary cursor-pointer"
        >
          <X className="h-4 w-4" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
