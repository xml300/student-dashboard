"use client";

import React, { useMemo, useState, useEffect } from "react";
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Cell,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/CivicPrimitives";
import type { AttendanceData } from "./LecturerReportContainer";

interface DataVisualizationsProps {
  attendanceData: AttendanceData[];
}

interface ChartPalette {
  primary: string;
  present: string;
  absent: string;
  late: string;
  verified: string;
  border: string;
  inkMuted: string;
  surface: string;
  ink: string;
}

function readPalette(): ChartPalette {
  if (typeof window === "undefined") {
    return {
      primary: "oklch(0.365 0.068 165)",
      present: "oklch(0.465 0.105 155)",
      absent: "oklch(0.495 0.155 24)",
      late: "oklch(0.555 0.135 68)",
      verified: "oklch(0.455 0.095 235)",
      border: "oklch(0.895 0.008 85)",
      inkMuted: "oklch(0.495 0.015 245)",
      surface: "oklch(1 0 0)",
      ink: "oklch(0.205 0.015 245)",
    };
  }
  const styles = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) =>
    styles.getPropertyValue(name).trim() || fallback;
  return {
    primary: v("--primary", "oklch(0.365 0.068 165)"),
    present: v("--status-present", "oklch(0.465 0.105 155)"),
    absent: v("--status-absent", "oklch(0.495 0.155 24)"),
    late: v("--status-late", "oklch(0.555 0.135 68)"),
    verified: v("--status-verified", "oklch(0.455 0.095 235)"),
    border: v("--border", "oklch(0.895 0.008 85)"),
    inkMuted: v("--ink-muted", "oklch(0.495 0.015 245)"),
    surface: v("--surface", "oklch(1 0 0)"),
    ink: v("--ink", "oklch(0.205 0.015 245)"),
  };
}

export default function DataVisualizations({
  attendanceData,
}: DataVisualizationsProps) {
  const [palette, setPalette] = useState<ChartPalette>(() => readPalette());

  useEffect(() => {
    setPalette(readPalette());
    const observer = new MutationObserver(() => setPalette(readPalette()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  const { trendData, statusData, topAbsentees } = useMemo(() => {
    const byDate: Record<
      string,
      { raw: number; name: string; present: number; total: number }
    > = {};
    const statusCounts: Record<string, number> = {
      Present: 0,
      Absent: 0,
      Excused: 0,
      Late: 0,
    };
    const absenteeMap: Record<string, { name: string; absences: number }> = {};

    for (const r of attendanceData) {
      const d = new Date(r.date);
      const dayKey = Number.isNaN(d.getTime())
        ? r.date
        : d.toISOString().slice(0, 10);
      const label = Number.isNaN(d.getTime())
        ? r.date
        : d.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            timeZone: "UTC",
          });
      if (!byDate[dayKey]) {
        byDate[dayKey] = {
          raw: d.getTime() || 0,
          name: label,
          present: 0,
          total: 0,
        };
      }
      const normStatus = (r.status || "").toLowerCase();
      if (normStatus === "present" || normStatus === "late") {
        byDate[dayKey].present += 1;
      }
      byDate[dayKey].total += 1;

      if (normStatus === "present") {
        statusCounts.Present += 1;
      } else if (normStatus === "late") {
        statusCounts.Late += 1;
      } else if (normStatus.includes("excused")) {
        statusCounts.Excused += 1;
      } else if (normStatus.includes("absent")) {
        statusCounts.Absent += 1;
      }

      if (normStatus.includes("absent")) {
        const id = String(r.studentId);
        if (!absenteeMap[id]) {
          absenteeMap[id] = { name: r.studentName, absences: 0 };
        }
        absenteeMap[id].absences += 1;
      }
    }

    const trend = Object.values(byDate)
      .sort((a, b) => a.raw - b.raw)
      .map((d) => ({
        name: d.name,
        attendance: d.total > 0 ? Math.round((d.present / d.total) * 100) : 0,
      }));

    const status = [
      { name: "Present", value: statusCounts.Present, fill: palette.present },
      { name: "Absent", value: statusCounts.Absent, fill: palette.absent },
      { name: "Excused", value: statusCounts.Excused, fill: palette.verified },
      { name: "Late", value: statusCounts.Late, fill: palette.late },
    ];

    const absentees = Object.values(absenteeMap)
      .sort((a, b) => b.absences - a.absences)
      .slice(0, 6);

    return { trendData: trend, statusData: status, topAbsentees: absentees };
  }, [attendanceData, palette]);

  if (attendanceData.length === 0) {
    return (
      <EmptyState
        icon={<BarChart3 />}
        title="No data to visualize"
        description="Select a course with recorded attendance or broaden your filters."
      />
    );
  }

  const tooltipStyle = {
    backgroundColor: palette.surface,
    border: `1px solid ${palette.border}`,
    borderRadius: "6px",
    color: palette.ink,
    fontSize: "12px",
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="ledger-surface p-5 space-y-4">
        <div>
          <h3 className="font-display text-lg font-medium text-foreground">
            Class Attendance Trend
          </h3>
          <p className="text-xs text-muted-foreground">
            Percentage of enrolled students present per session.
          </p>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData} margin={{ top: 8, right: 24, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={palette.border} />
              <XAxis
                dataKey="name"
                padding={{ left: 8, right: 12 }}
                tick={{ fill: palette.inkMuted, fontSize: 11 }}
                stroke={palette.border}
              />
              <YAxis
                domain={[0, 100]}
                unit="%"
                tick={{ fill: palette.inkMuted, fontSize: 11 }}
                stroke={palette.border}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey="attendance"
                name="Attendance %"
                stroke={palette.primary}
                strokeWidth={2}
                dot={{ r: 3, fill: palette.primary }}
                activeDot={{ r: 5, fill: palette.primary }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="ledger-surface p-5 space-y-4">
        <div>
          <h3 className="font-display text-lg font-medium text-foreground">
            Status Distribution
          </h3>
          <p className="text-xs text-muted-foreground">
            Breakdown of check-in outcomes across filtered entries.
          </p>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={statusData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={palette.border} />
              <XAxis
                dataKey="name"
                tick={{ fill: palette.inkMuted, fontSize: 11 }}
                stroke={palette.border}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: palette.inkMuted, fontSize: 11 }}
                stroke={palette.border}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="value" name="Records" radius={[4, 4, 0, 0]}>
                {statusData.map((entry, idx) => (
                  <Cell key={`cell-${idx}`} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="ledger-surface p-5 space-y-4 lg:col-span-2">
        <div>
          <h3 className="font-display text-lg font-medium text-foreground">
            Top Absentees
          </h3>
          <p className="text-xs text-muted-foreground">
            Students with the highest recorded absence counts in the selected window.
          </p>
        </div>
        {topAbsentees.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">
            Zero absences recorded in the current selection.
          </p>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topAbsentees}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={palette.border} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: palette.inkMuted, fontSize: 11 }}
                  stroke={palette.border}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: palette.inkMuted, fontSize: 11 }}
                  stroke={palette.border}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="absences"
                  name="Absences"
                  fill={palette.late}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}