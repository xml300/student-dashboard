import { Activity as ActivityIcon, ArrowUpRight } from "lucide-react";
import Link from "@/components/Link";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { formatLedgerDateTime } from "@/utils/format";
import { EmptyState } from "@/components/CivicPrimitives";

interface ActivityEntry {
  id: number;
  category: string;
  action: string;
  details: string;
  timestamp: string | null;
}

const UUID_RE =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

function sanitizeDetails(text: string): string {
  return text.replace(UUID_RE, (m) => m.slice(0, 8));
}

export function AdminOverviewActivityFeed() {
  const { data, loading, error, refetch } = useApi<ActivityEntry[]>(
    () => api.get<ActivityEntry[]>("admin/activities"),
    []
  );

  if (loading) {
    return (
      <div className="h-40 rounded-[8px] border border-border bg-surface p-5 space-y-3">
        <div className="h-5 w-44 rounded bg-surface-muted animate-pulse" />
        <div className="h-10 rounded bg-surface-muted animate-pulse" />
        <div className="h-10 rounded bg-surface-muted animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        compact
        icon={<ActivityIcon className="h-5 w-5" />}
        title="Unable to load recent activity"
        description={error}
        action={
          <button
            type="button"
            onClick={() => void refetch()}
            className="btn-secondary min-h-[40px] text-xs"
          >
            Retry
          </button>
        }
      />
    );
  }

  const items = Array.isArray(data) ? data.slice(0, 6) : [];

  return (
    <section className="ledger-surface overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-surface-muted/50 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-medium text-foreground">
            Recent System Activity
          </h2>
          <p className="text-xs text-muted-foreground">
            Latest portal events and administrative actions.
          </p>
        </div>
        <Link
          href="/admin/activities"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap shrink-0"
        >
          <span>View all</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="p-6">
          <EmptyState
            compact
            icon={<ActivityIcon className="h-5 w-5" />}
            title="No recent activity"
            description="Portal activity events will appear here."
          />
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li
              key={item.id}
              className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  {item.action}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {sanitizeDetails(item.details)}
                </p>
              </div>
              <span className="font-mono-tabular text-[11px] text-muted-foreground shrink-0 whitespace-nowrap">
                {formatLedgerDateTime(item.timestamp)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
