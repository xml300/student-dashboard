export default function AdminLoading() {
  return (
    <div className="space-y-6 p-4 md:p-6 animate-pulse" aria-busy="true" aria-label="Loading admin view">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded-md bg-muted" />
          <div className="h-4 w-80 rounded-md bg-muted/70" />
        </div>
        <div className="h-9 w-32 rounded-md bg-muted" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-xl border border-border bg-card p-4 space-y-3"
          >
            <div className="h-4 w-28 rounded bg-muted" />
            <div className="h-7 w-20 rounded bg-muted/80" />
          </div>
        ))}
      </div>

      <div className="h-72 rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="h-5 w-44 rounded bg-muted" />
        <div className="h-52 w-full rounded-lg bg-muted/50" />
      </div>
    </div>
  );
}
