import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { cn } from '@/utils/cn';

export function AlertBanner({
  type = 'error',
  message,
  onDismiss,
  className = '',
}) {
  if (!message) return null;

  const isError = type === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={cn(
        'flex items-center justify-between gap-2.5 rounded-xl border px-4 py-2.5 text-sm',
        isError
          ? 'border-brand-magenta/30 bg-brand-magenta/10 text-brand-magenta'
          : 'border-secondary/30 bg-secondary/10 text-secondary',
        className
      )}
    >
      <div className="flex items-center gap-2">
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0" />
        )}
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="cursor-pointer rounded p-0.5 hover:bg-black/5"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
