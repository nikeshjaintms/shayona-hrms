import { RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RANGE_OPTIONS } from './dashboardFormatters';

export function CustomTooltip({ active, payload, label, valueFormatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur-xs">
      {label && <p className="mb-1.5 font-semibold text-foreground">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div
            key={`${entry.dataKey || entry.name}-${idx}`}
            className="flex items-center justify-between gap-4"
          >
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: entry.color || entry.payload?.fill }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-foreground tabular-nums">
              {valueFormatter ? valueFormatter(entry.value, entry) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  iconBg = 'bg-[#e6f7fe] text-[#0077a8]',
  barColor = 'bg-primary',
  onClick,
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`group relative overflow-hidden rounded-2xl border border-border bg-card p-4 text-left shadow-xs transition-all ${
        onClick
          ? 'cursor-pointer hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md'
          : ''
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-1 ${barColor}`}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            {label}
          </p>
          <p className="mt-1.5 truncate text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {value}
          </p>
        </div>
        <span
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform ${iconBg} ${
            onClick ? 'group-hover:scale-105' : ''
          }`}
        >
          <Icon className="h-5 w-5" />
        </span>
      </div>
      {subtext && (
        <p className="mt-2 truncate text-[11px] text-muted-foreground">
          {subtext}
        </p>
      )}
    </Tag>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading dashboard analytics">
      <div className="h-[118px] animate-pulse rounded-2xl border border-border bg-card p-5">
        <div className="h-5 w-48 rounded bg-muted" />
        <div className="mt-3 h-3 w-72 rounded bg-muted" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-[108px] animate-pulse rounded-2xl border border-border bg-card p-4"
          >
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="mt-3 h-7 w-20 rounded bg-muted" />
            <div className="mt-3 h-2.5 w-32 rounded bg-muted" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="h-[300px] animate-pulse rounded-2xl border border-border bg-card p-5"
          >
            <div className="h-4 w-40 rounded bg-muted" />
            <div className="mt-4 h-[220px] rounded-xl bg-muted/60" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardHeader({
  eyebrow,
  title,
  subtitle,
  badgeLabel,
  badgeVariant = 'default',
  accentBarStyle,
  icon: Icon,
  iconClassName = 'bg-[#e6f7fe] text-[#0077a8]',
  days,
  onDaysChange,
  onRefresh,
  isFetching,
  quickActions = [],
  onNavigate,
  surfaceClassName = 'bg-card',
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-border shadow-xs ${surfaceClassName}`}
    >
      <div
        aria-hidden="true"
        className="h-1 w-full"
        style={
          accentBarStyle || { background: 'var(--brand-prism-gradient)' }
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6 sm:py-5">
        <div className="flex min-w-0 items-start gap-3">
          {Icon && (
            <span
              className={`hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl sm:inline-flex ${iconClassName}`}
            >
              <Icon className="h-5 w-5" />
            </span>
          )}
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                {eyebrow}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {title}
              </h1>
              {badgeLabel && (
                <Badge variant={badgeVariant} className="capitalize">
                  {badgeLabel}
                </Badge>
              )}
            </div>
            {subtitle && (
              <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Chart date range"
            className="inline-flex rounded-full border border-border bg-[#f8fcfe] p-0.5"
          >
            {RANGE_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => onDaysChange(option)}
                aria-pressed={days === option}
                className={
                  days === option
                    ? 'cursor-pointer rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white shadow-xs'
                    : 'cursor-pointer rounded-full px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground'
                }
              >
                {option}D
              </button>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={onRefresh}
            disabled={isFetching}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      {onNavigate && quickActions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border/70 bg-[#f8fcfe] px-4 py-2.5 sm:px-6">
          <span className="mr-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            Quick links
          </span>
          {quickActions.map(({ route, label, icon: ActionIcon }) => (
            <button
              key={route}
              type="button"
              onClick={() => onNavigate(route)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-[#e6f7fe] hover:text-[#0077a8]"
            >
              <ActionIcon className="h-3.5 w-3.5 text-primary" />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
