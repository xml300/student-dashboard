"use client";
import React, { useEffect, useId, useState } from "react";
import { TrendingUp } from "lucide-react";
import DashboardAttendanceTrend, {
  AttendanceTrendPoint,
} from "@/components/admin/DashboardAttendanceTrend";
import { EmptyState } from "@/components/CivicPrimitives";
import { api } from "@/lib/api";
import { logger } from "@/lib/logger";
import { cn } from "@/lib/utils";

export type TrendRange = "weekly" | "monthly" | "semester";

const RANGES: { id: TrendRange; label: string }[] = [
  { id: "weekly", label: "7 days" },
  { id: "monthly", label: "30 days" },
  { id: "semester", label: "Semester" },
];

export interface DashboardAttendanceTrendLoaderProps {
  initialDataByRange?: Partial<Record<TrendRange, AttendanceTrendPoint[]>>;
  defaultRange?: TrendRange;
  title?: string;
  subtitle?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}

const DashboardAttendanceTrendLoader: React.FC<
  DashboardAttendanceTrendLoaderProps
> = ({
  initialDataByRange,
  defaultRange = "monthly",
  title = "Attendance Trend",
  subtitle = "Session attendance rate measured against the 75% threshold",
  emptyTitle = "No trend records yet",
  emptyDescription,
}) => {
  const uid = useId();
  const hasServerData = initialDataByRange !== undefined;
  const [range, setRange] = useState<TrendRange>(() => {
    if (
      initialDataByRange &&
      (initialDataByRange[defaultRange]?.length ?? 0) === 0
    ) {
      if ((initialDataByRange.monthly?.length ?? 0) > 0) return "monthly";
      if ((initialDataByRange.semester?.length ?? 0) > 0) return "semester";
    }
    return defaultRange;
  });
  const [fetchedData, setFetchedData] = useState<AttendanceTrendPoint[]>([]);
  const [loading, setLoading] = useState(!hasServerData);

  useEffect(() => {
    if (hasServerData) return;

    let active = true;
    async function fetchTrend() {
      setLoading(true);
      try {
        const data = await api.get<AttendanceTrendPoint[]>(
          `/admin/dashboard/attendance-trend?range=${range}`
        );
        if (active) setFetchedData(Array.isArray(data) ? data : []);
      } catch (e) {
        logger.error("Failed to fetch attendance trend", { err: e, range });
        if (active) setFetchedData([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchTrend();
    return () => {
      active = false;
    };
  }, [hasServerData, range]);

  const trendData = hasServerData
    ? initialDataByRange?.[range] ?? []
    : fetchedData;

  const panelId = `${uid}-panel`;
  const activeTabId = `${uid}-tab-${range}`;

  return (
    <div className="w-full flex flex-col h-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-border">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-medium tracking-tight text-foreground">
            {title}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
        </div>

        <div
          role="tablist"
          aria-label="Attendance trend timeframe"
          className="inline-flex items-center p-1 rounded-[6px] bg-surface-muted border border-border self-start sm:self-auto"
        >
          {RANGES.map((item) => {
            const active = range === item.id;
            const tabId = `${uid}-tab-${item.id}`;
            return (
              <button
                key={item.id}
                id={tabId}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={panelId}
                onClick={() => setRange(item.id)}
                className={cn(
                  "inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center rounded-[4px] px-3 text-xs font-medium ledger-motion cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  active
                    ? "bg-surface text-foreground border border-border-strong/70"
                    : "border border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={activeTabId}
        className="flex-1 min-h-[240px] sm:min-h-[280px] w-full"
      >
        {loading ? (
          <div className="h-full w-full flex flex-col items-center justify-center gap-2 rounded-[6px] bg-surface-muted/40">
            <div className="h-5 w-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <span className="font-mono-tabular text-xs text-muted-foreground">
              Loading trend ledger...
            </span>
          </div>
        ) : trendData.length === 0 ? (
          <EmptyState
            compact
            icon={<TrendingUp />}
            title={emptyTitle}
            description={
              emptyDescription ??
              `Attendance points for the ${RANGES.find((r) => r.id === range)?.label.toLowerCase() ?? range} window will appear once sessions are recorded.`
            }
            className="h-full border-0 bg-surface-muted/50"
          />
        ) : (
          <DashboardAttendanceTrend data={trendData} />
        )}
      </div>
    </div>
  );
};

export default DashboardAttendanceTrendLoader;
