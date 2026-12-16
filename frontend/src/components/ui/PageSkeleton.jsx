export function PageSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="animate-pulse space-y-5"
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-24 rounded-xl border border-border bg-card p-4"
          >
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="mt-4 h-7 w-14 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="h-9 w-64 rounded-lg bg-muted" />
          <div className="flex gap-2">
            <div className="h-9 w-28 rounded-lg bg-muted" />
            <div className="h-9 w-28 rounded-lg bg-muted" />
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {[1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="h-12 w-full rounded-lg bg-muted/70" />
          ))}
        </div>
      </div>
    </div>
  );
}
