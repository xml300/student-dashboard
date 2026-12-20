"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity as ActivityIcon,
  ChevronDown,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  EmptyState,
  LedgerRow,
  SectionHeader,
  StatusBadge,
} from "@/components/CivicPrimitives";

export interface StudentActivityItem {
  id: string;
  category: "Attendance" | "Enrollment" | "Device";
  action: string;
  details: string;
  affectedItem: string;
  status: string;
  timestampMs: number;
  dateLabel: string;
  timeLabel: string;
}

interface ActivitiesClientProps {
  initialActivities: StudentActivityItem[];
}

export default function ActivitiesClient({
  initialActivities,
}: ActivitiesClientProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "category">(
    "newest"
  );
  const [refreshing, setRefreshing] = useState(false);

  const categories = ["all", "Attendance", "Enrollment", "Device"];

  const sortedActivities = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = initialActivities.filter((item) => {
      const matchesText =
        !query ||
        item.action.toLowerCase().includes(query) ||
        item.details.toLowerCase().includes(query) ||
        item.affectedItem.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query);
      const matchesCategory =
        filterCategory === "all" || item.category === filterCategory;
      return matchesText && matchesCategory;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "newest") return b.timestampMs - a.timestampMs;
      if (sortBy === "oldest") return a.timestampMs - b.timestampMs;
      return a.category.localeCompare(b.category);
    });
  }, [initialActivities, searchQuery, filterCategory, sortBy]);

  const handleRefresh = () => {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 350);
  };

  return (
    <div className="space-y-5 md:space-y-6">
      <SectionHeader
        eyebrow="Activity Log"
        folio="TERM 2026 · AUDIT TRAIL"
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
            placeholder="Search course code, action, or detail..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="admin-input pl-10"
            aria-label="Search activities"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
          <div className="relative">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              aria-label="Filter by category"
              className="admin-input appearance-none pr-9 cursor-pointer"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "all" ? "All Categories" : cat}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
          </div>

          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "newest" | "oldest" | "category")
              }
              aria-label="Sort activities"
              className="admin-input appearance-none pr-9 cursor-pointer"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="category">Category (A–Z)</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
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
                  className="py-3 px-4 font-sans text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground"
                >
                  Status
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
                sortedActivities.map((activity) => (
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
                      <span className="font-mono-tabular text-xs text-foreground">
                        {activity.affectedItem}
                      </span>
                    </td>
                    <td className="py-3 px-4 align-top text-xs text-muted-foreground">
                      {activity.category}
                    </td>
                    <td className="py-3 px-4 align-top">
                      <StatusBadge status={activity.status} size="sm" />
                    </td>
                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                      <span className="font-mono-tabular text-xs text-foreground block">
                        {activity.dateLabel}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-muted-foreground block mt-0.5">
                        {activity.timeLabel}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-12 px-4 text-center">
                    <p className="font-display text-base font-medium text-foreground">
                      No matching activity records
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Adjust your search query or category filter.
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
            {sortedActivities.map((activity) => (
              <LedgerRow
                key={activity.id}
                code={activity.affectedItem}
                title={activity.action}
                subtitle={activity.category}
                meta={`${activity.dateLabel} · ${activity.timeLabel}`}
                status={activity.status}
                href={
                  activity.category === "Device"
                    ? "/device"
                    : activity.affectedItem
                      ? `/courses/${activity.affectedItem}`
                      : undefined
                }
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<ActivityIcon className="h-5 w-5" />}
            title="No matching activity records"
            description="Your attendance check-ins, enrollments, and device bindings will appear here."
          />
        )}
      </div>
    </div>
  );
}
