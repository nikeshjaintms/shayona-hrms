export function Field({
  label,
  htmlFor,
  required = false,
  hint,
  error,
  children,
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
          {label}
          {required && <span className="ml-1 text-brand-magenta">*</span>}
        </label>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
      {error && (
        <p role="alert" className="text-xs font-medium text-brand-magenta">
          {error}
        </p>
      )}
    </div>
  );
}
