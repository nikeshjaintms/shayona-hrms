import { Hash, History } from 'lucide-react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useGetLockerDocumentLogsQuery } from './lockerApi';
import { formatDateTime } from './lockerSchema';

function getActionBadgeVariant(action) {
  switch (action) {
    case 'FAILED_UNLOCK':
      return 'magenta';
    case 'UNLOCK':
      return 'secondary';
    case 'CHANGE_PASSWORD':
      return 'gold';
    case 'UPLOAD':
      return 'default';
    default:
      return 'outline';
  }
}

function shortHash(value) {
  if (!value) return '—';
  return `${String(value).slice(0, 10)}…${String(value).slice(-6)}`;
}

export function DocumentLogsModal({ open, doc, onClose }) {
  const {
    data,
    isFetching,
    error,
  } = useGetLockerDocumentLogsQuery(doc?.id, {
    skip: !open || !doc?.id,
  });

  const logs = data?.logs || [];

  return (
    <Modal
      open={open && Boolean(doc)}
      onClose={onClose}
      title="Audit History (Hash Chain)"
      subtitle={doc ? `Tamper-evident access log for "${doc.title}"` : ''}
      titleId="locker-logs-title"
      maxWidthClass="max-w-2xl"
      footer={
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="max-h-[65vh] overflow-y-auto p-5">
        {error && (
          <AlertBanner
            type="error"
            message={error?.data?.message || 'Unable to load audit logs.'}
            className="mb-3"
          />
        )}

        {isFetching ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Loading audit history...
          </p>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center text-muted-foreground">
            <History className="h-6 w-6 opacity-60" />
            <p className="text-sm">No audit entries recorded yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {logs.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-border bg-card p-3.5 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant={getActionBadgeVariant(entry.action)}>
                      {entry.action}
                    </Badge>
                    <span className="text-xs font-medium text-muted-foreground">
                      Block #{entry.id}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatDateTime(entry.createdAt)}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-1.5 rounded-lg bg-muted/40 px-3 py-2 font-mono text-[11px] text-muted-foreground sm:grid-cols-2">
                  <div className="flex items-center gap-1.5 truncate">
                    <Hash className="h-3 w-3 shrink-0" />
                    <span className="text-foreground">prev:</span>
                    <span className="truncate" title={entry.prevHash}>
                      {shortHash(entry.prevHash)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 truncate">
                    <Hash className="h-3 w-3 shrink-0 text-primary" />
                    <span className="text-foreground">hash:</span>
                    <span className="truncate" title={entry.entryHash}>
                      {shortHash(entry.entryHash)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
