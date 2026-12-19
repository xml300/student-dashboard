"use client";
import React, { useEffect, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

export interface AttendanceTrendPoint {
  date: string;
  rate: number;
}

interface DashboardAttendanceTrendProps {
  data: AttendanceTrendPoint[];
}

const CustomTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) => {
  if (active && payload && payload.length) {
    const value = payload[0].value;
    const onTarget = value >= 75;
    return (
      <div className="bg-card-background border border-border-color rounded-lg px-3.5 py-2.5 shadow-lg text-xs">
        <div className="text-muted-foreground font-medium mb-1">{label}</div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-base font-bold text-foreground tabular-nums">
            {value}%
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
              onTarget
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
            }`}
          >
            {onTarget ? "On Target" : "Below Target"}
          </span>
        </div>
      </div>
    );
  }
  return null;
};

const DashboardAttendanceTrend: React.FC<DashboardAttendanceTrendProps> = ({ data }) => {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const checkDark = () => {
      const root = document.documentElement;
      setIsDark(
        root.classList.contains("dark") || root.getAttribute("data-theme") === "dark"
      );
    };
    checkDark();
    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  const gridColor = isDark ? "#1F2736" : "#E4E7EC";
  const tickColor = isDark ? "#8A96A8" : "#667085";
  const strokeColor = isDark ? "#3B82F6" : "#2563EB";

  return (
    <div className="w-full h-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 16, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="attendanceAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity={0.28} />
              <stop offset="100%" stopColor={strokeColor} stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: tickColor }}
            axisLine={{ stroke: gridColor }}
            tickLine={false}
            dy={6}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 11, fill: tickColor }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine
            y={75}
            stroke="#10B981"
            strokeDasharray="4 4"
            strokeWidth={1.5}
            label={{
              value: "75% Target",
              position: "insideTopRight",
              fill: "#10B981",
              fontSize: 11,
              fontWeight: 600,
            }}
          />
          <Area
            type="monotone"
            dataKey="rate"
            stroke={strokeColor}
            strokeWidth={2.5}
            fill="url(#attendanceAreaGradient)"
            dot={{ r: 3.5, fill: strokeColor, strokeWidth: 2, stroke: isDark ? "#121721" : "#FFFFFF" }}
            activeDot={{ r: 5.5, fill: strokeColor, strokeWidth: 2, stroke: isDark ? "#121721" : "#FFFFFF" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export default DashboardAttendanceTrend;
