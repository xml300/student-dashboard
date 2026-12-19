"use client";
import React, { useState } from "react";
import {
  UserIcon,
  ClockIcon,
  CalendarDaysIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
} from "@heroicons/react/24/outline";
import { Activity } from "@/types/data";

export type ExtenActivity = Omit<Activity, "timestamp"> & {
  user: string | undefined;
  userName: string | undefined;
  timestamp: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

function getCategoryStyle(category: string) {
  switch (category) {
    case "Device Management":
      return "bg-blue-500/10 text-blue-700 dark:text-blue-400";
    case "User Management":
      return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
    case "Course Management":
      return "bg-teal-500/10 text-teal-700 dark:text-teal-400";
    case "Reporting":
      return "bg-amber-500/10 text-amber-700 dark:text-amber-400";
    default:
      return "bg-surface-subtle text-muted-foreground";
  }
}

const LecturerAdminActivitiesClient = ({
  initialActivities,
}: {
  initialActivities: ExtenActivity[];
}) => {
  const [activities] = useState<ExtenActivity[]>(initialActivities);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [sortBy, setSortBy] = useState("timestamp-desc");

  const categories = [
    "all",
    "Device Management",
    "User Management",
    "Course Management",
    "Reporting",
  ];

  const filteredActivities = activities.filter((activity) => {
    const q = searchQuery.toLowerCase();
    const textMatch =
      !q ||
      (activity.userName?.toLowerCase() || "").includes(q) ||
      (activity.action?.toLowerCase() || "").includes(q) ||
      (activity.details?.toLowerCase() || "").includes(q) ||
      (activity.affectedItem?.toLowerCase() || "").includes(q);
    const categoryMatch = filterCategory === "all" || activity.category === filterCategory;
    return textMatch && categoryMatch;
  });

  const sortedActivities = [...filteredActivities].sort((a, b) => {
    const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    if (sortBy === "timestamp-desc") return timeB - timeA;
    if (sortBy === "timestamp-asc") return timeA - timeB;
    if (sortBy === "user-asc") return (a.userName || "").localeCompare(b.userName || "");
    if (sortBy === "user-desc") return (b.userName || "").localeCompare(a.userName || "");
    return 0;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Activity Log
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Audit trail of administrative actions across devices, courses, and reports.
          </p>
        </div>
        <div className="text-xs font-mono text-muted-foreground">
          {sortedActivities.length} {sortedActivities.length === 1 ? "event" : "events"}
        </div>
      </div>

      {/* Controls */}
      <div className="admin-card p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            placeholder="Search actions, details, or items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="admin-input pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <FunnelIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Filter:</span>
          </div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="admin-input w-auto min-w-[160px]"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "all" ? "All Categories" : cat}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="admin-input w-auto min-w-[145px]"
          >
            <option value="timestamp-desc">Newest First</option>
            <option value="timestamp-asc">Oldest First</option>
            <option value="user-asc">User (A–Z)</option>
            <option value="user-desc">User (Z–A)</option>
          </select>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block admin-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border-color">
            <thead>
              <tr className="bg-surface-subtle/60">
                <th className="py-3 px-5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Action
                </th>
                <th className="py-3 px-5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Details
                </th>
                <th className="py-3 px-5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Category
                </th>
                <th className="py-3 px-5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Timestamp
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-color">
              {sortedActivities.length > 0 ? (
                sortedActivities.map((activity) => {
                  const dt = activity.timestamp ? new Date(activity.timestamp) : null;
                  return (
                    <tr
                      key={activity.id}
                      className="hover:bg-surface-subtle/40 transition-colors"
                    >
                      <td className="py-3.5 px-5 text-sm font-medium text-foreground">
                        {activity.action}
                        {activity.affectedItem && (
                          <div className="text-xs font-normal text-muted-foreground mt-0.5">
                            {activity.affectedItem}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-sm text-muted-foreground max-w-md">
                        {activity.details}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getCategoryStyle(
                            activity.category
                          )}`}
                        >
                          {activity.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap font-mono text-xs text-muted-foreground">
                        {dt ? (
                          <div>
                            <div>{dt.toLocaleDateString()}</div>
                            <div className="opacity-75">
                              {dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </div>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="py-12 px-5 text-center text-sm text-muted-foreground">
                    No activities found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {sortedActivities.length > 0 ? (
          sortedActivities.map((activity) => {
            const dt = activity.timestamp ? new Date(activity.timestamp) : null;
            return (
              <div key={activity.id} className="admin-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm text-foreground">{activity.action}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{activity.details}</p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${getCategoryStyle(
                      activity.category
                    )}`}
                  >
                    {activity.category}
                  </span>
                </div>
                <div className="pt-3 border-t border-border-color flex items-center justify-between text-xs text-muted-foreground">
                  {activity.userName ? (
                    <span className="inline-flex items-center gap-1.5">
                      <UserIcon className="h-3.5 w-3.5" />
                      {activity.userName}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDaysIcon className="h-3.5 w-3.5" />
                      {dt ? dt.toLocaleDateString() : "—"}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 font-mono">
                    <ClockIcon className="h-3.5 w-3.5" />
                    {dt ? dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="admin-card p-8 text-center text-sm text-muted-foreground">
            No activities found matching your criteria.
          </div>
        )}
      </div>
    </div>
  );
};

export default LecturerAdminActivitiesClient;
