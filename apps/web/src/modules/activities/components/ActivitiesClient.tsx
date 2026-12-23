import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity as ActivityIcon, RefreshCw, Search } from "lucide-react";
import { EmptyState, SectionHeader } from "@/components/CivicPrimitives";
import type { Activity } from "@attendiq/shared";
import { formatLedgerDate, formatLedgerTime } from "@/lib/format";

interface ActivitiesClientProps {
  initialActivities: Activity[];
}

function getActivityDate(activity: Activity): Date | string | null {
  return activity.timestamp ?? activity.createdAt ?? null;
}

function getActivityTimeMs(activity: Activity): number {
  const value = getActivityDate(activity);
  if (!value) return 0;
  const ms =
    value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function getCategoryClass(category: string): string {
  const c = (category || "").toLowerCase();
  if (c.includes("device")) {
    return "bg-status-verified-soft text-status-verified border-status-verified/25";
  }
  if (c.includes("attendance") || c.includes("user") || c.includes("auth")) {
    return "bg-status-present-soft text-status-present border-status-present/25";
  }
  if (c.includes("course") || c.includes("enrollment") || c.includes("session")) {
    return "bg-primary-soft text-primary border-primary/25";
  }
  if (c.includes("report")) {
    return "bg-status-late-soft text-status-late border-status-late/25";
  }
  return "bg-surface-muted text-muted-foreground border-border";
}

function getAccentBarClass(category: string): string {
  const c = (category || "").toLowerCase();
  if (c.includes("device")) return "bg-status-verified";
  if (c.includes("attendance") || c.includes("user") || c.includes("auth")) {
    return "bg-status-present";
  }
  if (c.includes("report")) return "bg-status-late";
  return "bg-border-strong";
}

function formatShortRef(value?: string | null): string {
  if (!value) return "—";
  return value.length > 12 ? value.slice(0, 8) : value;
}

export default function ActivitiesClient({
  initialActivities,
}: ActivitiesClientProps) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "category">(
    "newest"
  );
  const [refreshing, setRefreshing] = useState(false);

  const categories = useMemo(
    () => [
      "all",
      ...Array.from(
        new Set(initialActivities.map((a) => a.category).filter(Boolean))
      ).sort(),
    ],
    [initialActivities]
  );

  const sortedActivities = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = initialActivities.filter((item) => {
      const matchesText =
        !query ||
        item.action.toLowerCase().includes(query) ||
        item.details.toLowerCase().includes(query) ||
        (item.affectedItem?.toLowerCase() ?? "").includes(query) ||
        item.category.toLowerCase().includes(query);
      const matchesCategory =
        filterCategory === "all" || item.category === filterCategory;
      return matchesText && matchesCategory;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "newest") {
        return getActivityTimeMs(b) - getActivityTimeMs(a);
      }
      if (sortBy === "oldest") {
        return getActivityTimeMs(a) - getActivityTimeMs(b);
      }
      const catCompare = a.category.localeCompare(b.category);
      return catCompare !== 0
        ? catCompare
        : getActivityTimeMs(b) - getActivityTimeMs(a);
    });
  }, [initialActivities, searchQuery, filterCategory, sortBy]);

  const handleRefresh = () => {
    setRefreshing(true);
    navigate(0);
    setTimeout(() => setRefreshing(false), 350);
  };

  return (
    <div className="space-y-5 md:space-y-6">
      <SectionHeader
        eyebrow="Activity Log"
        folio={`${sortedActivities.length} ${sortedActivities.length === 1 ? "EVENT" : "EVENTS"}`}
        title="Activities"
        subtitle="Chronological audit trail of your attendance check-ins, course enrollments, and device bindings."
        headingLevel="h1"
        bordered
        actions={
          <button
            type="button"
            onClick={handleRefresh}
            className="btn-secondary inline-flex min-h-[44px] items-center gap-2"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        }
      />

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Search action, reference, or detail..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="admin-input pl-10"
            aria-label="Search activities"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            aria-label="Filter by category"
            className="admin-input h-11 py-0 cursor-pointer"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "all" ? "All Categories" : cat}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "newest" | "oldest" | "category")
            }
            aria-label="Sort activities"
            className="admin-input h-11 py-0 cursor-pointer"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="category">Category (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Desktop Tabular-Mono Table (>= md) */}
      <div className="hidden md:block ledger-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-muted text-left">
                <th
                  scope="col"
                  className="py-3 px-4 font-sans text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground"
                >
                  Event
                </th>
                <th
                  scope="col"
                  className="py-3 px-4 font-sans text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground"
                >
                  Reference
                </th>
                <th
                  scope="col"
                  className="py-3 px-4 font-sans text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground"
                >
                  Category
                </th>
                <th
                  scope="col"
                  className="py-3 px-4 font-sans text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground text-right"
                >
                  Timestamp
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sortedActivities.length > 0 ? (
                sortedActivities.map((activity) => {
                  const dateValue = getActivityDate(activity);
                  return (
                    <tr
                      key={activity.id}
                      className="hover:bg-surface-muted/45 ledger-motion"
                    >
                      <td className="py-3 px-4 align-top">
                        <p className="font-medium text-foreground">
                          {activity.action}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5 max-w-md">
                          {activity.details}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <span
                          title={activity.affectedItem || undefined}
                          className="font-mono-tabular text-xs text-foreground"
                        >
                          {formatShortRef(activity.affectedItem)}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded-[4px] border text-[11px] font-medium leading-none ${getCategoryClass(
                            activity.category
                          )}`}
                        >
                          {activity.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <span className="font-mono-tabular text-xs text-foreground block">
                          {formatLedgerDate(dateValue)}
                        </span>{" "}
                        <span className="font-mono-tabular text-[11px] text-muted-foreground block mt-0.5">
                          {formatLedgerTime(dateValue)} UTC
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="py-12 px-4 text-center">
                    <p className="font-display text-base font-medium text-foreground">
                      No matching activity records
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {initialActivities.length === 0
                        ? "Your attendance check-ins, enrollments, and device bindings will appear here."
                        : "Adjust your search query or category filter."}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Compact Pocket-Ledger Rows (< md) */}
      <div className="md:hidden">
        {sortedActivities.length > 0 ? (
          <div className="ledger-surface divide-y divide-border overflow-hidden">
            {sortedActivities.map((activity) => {
              const dateValue = getActivityDate(activity);
              const shortRef = formatShortRef(activity.affectedItem);
              return (
                <div
                  key={activity.id}
                  className="relative bg-surface pl-4 pr-3.5 py-3 space-y-1.5"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-0 bottom-0 w-[3px] ${getAccentBarClass(
                      activity.category
                    )}`}
                  />

                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-foreground leading-snug min-w-0">
                      {activity.action}
                    </p>
                    <span
                      className={`shrink-0 inline-flex items-center px-2 py-1 rounded-[4px] border text-[10px] font-medium leading-none ${getCategoryClass(
                        activity.category
                      )}`}
                    >
                      {activity.category}
                    </span>
                  </div>

                  {activity.details && (
                    <p className="text-xs text-muted-foreground leading-relaxed break-words">
                      {activity.details}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-3 pt-0.5 font-mono-tabular text-[11px] text-muted-foreground">
                    <span
                      title={activity.affectedItem || undefined}
                      className="truncate min-w-0"
                    >
                      {shortRef !== "—" ? `Ref: ${shortRef}` : ""}
                    </span>
                    <span className="whitespace-nowrap shrink-0">
                      {formatLedgerDate(dateValue)} {formatLedgerTime(dateValue)}{" "}
                      UTC
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<ActivityIcon className="h-5 w-5" />}
            title="No matching activity records"
            description={
              initialActivities.length === 0
                ? "Your attendance check-ins, enrollments, and device bindings will appear here."
                : "Adjust your search query or category filter."
            }
          />
        )}
      </div>
    </div>
  );
}
