export function DashboardChartCard({
  title,
  subtitle,
  icon: Icon,
  accentClass = 'bg-[#e6f7fe] text-[#0077a8]',
  action,
  badge,
  children,
  className = '',
}) {
  return (
    <article
      className={`flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/70 bg-[#f8fcfe]/70 px-4 py-3 sm:px-5 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {Icon && (
            <span
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${accentClass}`}
            >
              <Icon className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-sm font-semibold text-foreground">
                {title}
              </h2>
              {badge}
            </div>
            {subtitle && (
              <p className="truncate text-[11px] text-muted-foreground">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="flex-1 p-4 sm:p-5">{children}</div>
    </article>
  );
}

export function ChartEmptyState({ message = 'No data available yet.' }) {
  return (
    <div className="flex h-[220px] items-center justify-center rounded-xl border border-dashed border-border bg-[#f8fcfe] px-4 text-center text-xs text-muted-foreground">
      {message}
    </div>
  );
}
