"use client";
import DashboardAttendanceTrend, { AttendanceTrendPoint } from "@/components/admin/DashboardAttendanceTrend";
import { api } from "@/lib/api";
import { logger } from "@/lib/logger";
import React, { useEffect, useState } from "react";

const RANGES: { id: "weekly" | "monthly" | "semester"; label: string }[] = [
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "semester", label: "Semester" },
];

const DashboardAttendanceTrendLoader: React.FC = () => {
  const [trendData, setTrendData] = useState<AttendanceTrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<"weekly" | "monthly" | "semester">("weekly");

  useEffect(() => {
    let active = true;
    async function fetchTrend() {
      setLoading(true);
      try {
        const data = await api.get<AttendanceTrendPoint[]>(
          `/admin/dashboard/attendance-trend?range=${range}`
        );
        if (active) setTrendData(Array.isArray(data) ? data : []);
      } catch (e) {
        logger.error("Failed to fetch attendance trend", { err: e, range });
        if (active) setTrendData([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchTrend();
    return () => {
      active = false;
    };
  }, [range]);

  return (
    <div className="w-full flex flex-col h-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-semibold text-foreground">Attendance Trend</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Percentage of students present vs. 75% institutional threshold
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-lg bg-surface-subtle border border-border-color self-start sm:self-auto">
          {RANGES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setRange(item.id)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
                range === item.id
                  ? "bg-card-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-[270px] w-full">
        {loading ? (
          <div className="h-full w-full flex flex-col items-center justify-center gap-2 rounded-lg bg-surface-subtle/50 animate-pulse">
            <div className="h-5 w-5 rounded-full border-2 border-primary-accent border-t-transparent animate-spin" />
            <span className="text-xs text-muted-foreground">Loading attendance trend...</span>
          </div>
        ) : trendData.length === 0 ? (
          <div className="h-full w-full flex flex-col items-center justify-center rounded-lg border border-dashed border-border-color text-center px-4">
            <p className="text-sm font-medium text-foreground">No trend data available</p>
            <p className="text-xs text-muted-foreground mt-1">
              Attendance points for the {range} period will appear once sessions are recorded.
            </p>
          </div>
        ) : (
          <DashboardAttendanceTrend data={trendData} />
        )}
      </div>
    </div>
  );
};

export default DashboardAttendanceTrendLoader;
