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

export function AdminOverviewActivityFeed() {
  const { data, loading } = useApi<ActivityEntry[]>(
    () => api.get<ActivityEntry[]>("admin/activities"),
    []
  );

  if (loading) {
    return (
      <div className="h-40 rounded-[8px] border border-border bg-surface animate-pulse" />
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
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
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
                  {item.details}
                </p>
              </div>
              <span className="font-mono-tabular text-[11px] text-muted-foreground shrink-0">
                {formatLedgerDateTime(item.timestamp)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
