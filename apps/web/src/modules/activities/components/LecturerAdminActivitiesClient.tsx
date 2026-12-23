import React, { useState, useMemo } from "react";
import { Activity as ActivityIcon, Search } from "lucide-react";
import { SectionHeader, EmptyState } from "@/components/CivicPrimitives";
import { formatLedgerDate, formatLedgerTime } from "@/utils/format";

export interface ExtenActivity {
  id: number;
  category: string;
  action: string;
  affectedItem: string | null;
  details: string;
  timestamp: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

function getCategoryClass(category: string): string {
  const c = (category || "").toLowerCase();
  if (c.includes("device")) {
    return "bg-status-verified-soft text-status-verified border-status-verified/25";
  }
  if (c.includes("user") || c.includes("auth")) {
    return "bg-status-present-soft text-status-present border-status-present/25";
  }
  if (c.includes("course") || c.includes("session")) {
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
  if (c.includes("user") || c.includes("auth")) return "bg-status-present";
  if (c.includes("report")) return "bg-status-late";
  return "bg-border-strong";
}

const UUID_RE =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

function formatShortRef(value?: string | null): string {
  if (!value) return "—";
  return value.length > 12 ? value.slice(0, 8) : value;
}

function sanitizeDetails(text: string): string {
  return text.replace(UUID_RE, (m) => m.slice(0, 8));
}

export default function LecturerAdminActivitiesClient({
  initialActivities,
  isAdmin,
}: {
  initialActivities: ExtenActivity[];
  isAdmin: boolean;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [sortBy, setSortBy] = useState<"desc" | "asc">("desc");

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
    const q = searchQuery.trim().toLowerCase();
    return initialActivities
      .filter((activity) => {
        const textMatch =
          !q ||
          activity.action?.toLowerCase().includes(q) ||
          activity.details?.toLowerCase().includes(q) ||
          (activity.affectedItem?.toLowerCase() || "").includes(q) ||
          activity.category?.toLowerCase().includes(q);
        const categoryMatch =
          filterCategory === "all" || activity.category === filterCategory;
        return textMatch && categoryMatch;
      })
      .sort((a, b) => {
        const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return sortBy === "desc" ? tb - ta : ta - tb;
      });
  }, [initialActivities, searchQuery, filterCategory, sortBy]);

  return (
    <div className="space-y-6">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow={isAdmin ? "Campus Admin · Activity Feed" : "Staff Portal · Course Log"}
        folio={`${sortedActivities.length} ${sortedActivities.length === 1 ? "EVENT" : "EVENTS"}`}
        title={isAdmin ? "Campus System Activity" : "Course Activity Log"}
        subtitle={
          isAdmin
            ? "Chronological activity feed across courses, devices, and user events. See Audit Logs for immutable security records."
            : "Events related to your assigned courses, lecture sessions, and account activity."
        }
      />

      {/* Controls */}
      <div className="ledger-surface p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input
            type="search"
            aria-label="Search activity actions, details, or items"
            placeholder="Search actions, details, or items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="admin-input pl-9"
          />
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            aria-label="Filter by category"
            className="admin-input sm:w-auto sm:min-w-[170px]"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "all" ? "All Categories" : cat}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "desc" | "asc")}
            aria-label="Sort order"
            className="admin-input sm:w-auto sm:min-w-[140px]"
          >
            <option value="desc">Newest First</option>
            <option value="asc">Oldest First</option>
          </select>
        </div>
      </div>

      {sortedActivities.length === 0 ? (
        <EmptyState
          icon={<ActivityIcon />}
          title="No activity events found"
          description={
            initialActivities.length === 0
              ? isAdmin
                ? "System events will appear here as staff and students interact with AttendIQ."
                : "No activity events matched your assigned courses yet."
              : "Try adjusting your search query or category filter."
          }
        />
      ) : (
        <div className="ledger-surface overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  <th scope="col" className="py-3 px-5 text-left">Action</th>
                  <th scope="col" className="py-3 px-5 text-left">Details</th>
                  <th scope="col" className="py-3 px-5 text-left">Category</th>
                  <th scope="col" className="py-3 px-5 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sortedActivities.map((activity) => {
                  const dateVal = activity.timestamp ?? activity.createdAt;
                  const shortRef = formatShortRef(activity.affectedItem);
                  return (
                    <tr
                      key={activity.id}
                      className="hover:bg-surface-muted/40 ledger-motion"
                    >
                      <td className="py-3 px-5 font-medium text-foreground">
                        {activity.action}
                        {activity.affectedItem && (
                          <div
                            title={activity.affectedItem}
                            className="font-mono-tabular text-[11px] font-normal text-muted-foreground mt-0.5"
                          >
                            Ref: {shortRef}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-5 text-muted-foreground max-w-md">
                        {sanitizeDetails(activity.details)}
                      </td>
                      <td className="py-3 px-5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded-[4px] border text-[11px] font-medium leading-none ${getCategoryClass(
                            activity.category
                          )}`}
                        >
                          {activity.category}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap font-mono-tabular text-xs text-muted-foreground">
                        <div>{formatLedgerDate(dateVal)}</div>{" "}
                        <div className="opacity-75">
                          {formatLedgerTime(dateVal)} UTC
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="md:hidden divide-y divide-border">
            {sortedActivities.map((activity) => {
              const dateVal = activity.timestamp ?? activity.createdAt;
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
                      {sanitizeDetails(activity.details)}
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
                      {formatLedgerDate(dateVal)} {formatLedgerTime(dateVal)} UTC
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
