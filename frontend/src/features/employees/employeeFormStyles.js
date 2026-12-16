export const selectBaseClass =
  'flex h-10 w-full rounded-lg border bg-card px-3 py-2 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:bg-muted/40 disabled:opacity-75';

export const textareaBaseClass =
  'flex min-h-[76px] w-full rounded-lg border bg-card px-3 py-2 text-sm text-foreground shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:bg-muted/40 disabled:opacity-75 resize-y';

export function getControlClass(base, hasError, extra = '') {
  const borderClass = hasError
    ? 'border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20'
    : 'border-input focus-visible:border-primary focus-visible:ring-primary/15';
  return `${base} ${borderClass} ${extra}`.trim();
}
