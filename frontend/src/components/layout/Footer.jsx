import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

export function Footer({ apiStatus }) {
  const year = new Date().getFullYear();
  const isConnected = apiStatus === 'connected';

  return (
    <footer className="flex min-h-[52px] flex-col items-start justify-between gap-2 border-t border-border bg-card px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:gap-3 sm:py-2.5 sm:text-[13px] lg:px-6">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex items-center gap-1" aria-hidden="true">
          <span className="h-[7px] w-[7px] rounded-full bg-brand-cyan" />
          <span className="h-[7px] w-[7px] rounded-full bg-brand-green" />
          <span className="h-[7px] w-[7px] rounded-full bg-brand-gold" />
          <span className="h-[7px] w-[7px] rounded-full bg-brand-magenta" />
        </span>
        <span>
          &copy; {year}{' '}
          <strong className="font-semibold text-foreground">
            Shayona Glass Decor
          </strong>{' '}
          &middot; HRMS
        </span>
      </div>

      <div className="flex items-center gap-3">
        <Badge
          variant={isConnected ? 'secondary' : 'gold'}
          title="Node.js Express Backend Status"
        >
          <span
            aria-hidden="true"
            className="h-[7px] w-[7px] rounded-full bg-current"
          />
          Node API:{' '}
          {isConnected
            ? 'Connected'
            : apiStatus === 'checking'
              ? 'Checking...'
              : 'Standby'}
        </Badge>
        <Separator orientation="vertical" className="h-3.5" />
        <span className="text-xs text-muted-foreground">Theme Shell v1.0</span>
      </div>
    </footer>
  );
}
