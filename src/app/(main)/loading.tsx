export default function MainLoading() {
  return (
    <div className="space-y-6 p-4 md:p-6 animate-pulse" aria-busy="true" aria-label="Loading page">
      <div className="space-y-2">
        <div className="h-7 w-48 rounded-md bg-muted" />
        <div className="h-4 w-72 rounded-md bg-muted/70" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-xl border border-border bg-card p-4 space-y-3"
          >
            <div className="h-4 w-24 rounded bg-muted" />
            <div className="h-7 w-16 rounded bg-muted/80" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-64 rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="h-5 w-36 rounded bg-muted" />
          <div className="h-4 w-full rounded bg-muted/60" />
          <div className="h-4 w-5/6 rounded bg-muted/60" />
          <div className="h-4 w-4/6 rounded bg-muted/60" />
        </div>
        <div className="h-64 rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="h-5 w-36 rounded bg-muted" />
          <div className="h-4 w-full rounded bg-muted/60" />
          <div className="h-4 w-5/6 rounded bg-muted/60" />
          <div className="h-4 w-4/6 rounded bg-muted/60" />
        </div>
      </div>
    </div>
  );
}
