"use client";
import React, { useEffect, useMemo, useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceArea,
} from "recharts";
import { StatusBadge } from "@/components/CivicPrimitives";

export interface AttendanceTrendPoint {
  date: string;
  rate: number;
}

interface DashboardAttendanceTrendProps {
  data: AttendanceTrendPoint[];
}

interface ChartThemeTokens {
  primary: string;
  border: string;
  inkMuted: string;
  surface: string;
  target: string;
  riskBand: string;
}

const DEFAULT_TOKENS: ChartThemeTokens = {
  primary: "var(--primary)",
  border: "var(--border)",
  inkMuted: "var(--ink-muted)",
  surface: "var(--surface)",
  target: "var(--status-present)",
  riskBand: "var(--status-absent)",
};

function readChartTokens(): ChartThemeTokens {
  if (typeof window === "undefined") return DEFAULT_TOKENS;
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) =>
    styles.getPropertyValue(name).trim() || fallback;

  return {
    primary: read("--primary", "var(--primary)"),
    border: read("--border", "var(--border)"),
    inkMuted: read("--ink-muted", "var(--ink-muted)"),
    surface: read("--surface", "var(--surface)"),
    target: read("--status-present", "var(--status-present)"),
    riskBand: read("--status-absent", "var(--status-absent)"),
  };
}

function formatAxisDate(raw: string): string {
  if (!raw) return "";
  const parsed = new Date(`${raw}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function computeEvenTicks(data: AttendanceTrendPoint[], maxTicks = 6): string[] {
  if (data.length <= maxTicks) {
    return data.map((d) => d.date);
  }
  const indices = new Set<number>();
  const step = (data.length - 1) / (maxTicks - 1);
  for (let i = 0; i < maxTicks; i++) {
    indices.add(Math.round(i * step));
  }
  indices.add(0);
  indices.add(data.length - 1);
  return Array.from(indices)
    .sort((a, b) => a - b)
    .map((idx) => data[idx].date);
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
      <div className="rounded-[6px] border border-border bg-surface px-3 py-2 shadow-md text-xs">
        <div className="font-mono-tabular text-[11px] text-muted-foreground mb-1">
          {label ? formatAxisDate(label) : ""}
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono-tabular text-base font-medium text-foreground">
            {value}%
          </span>
          <StatusBadge
            status={onTarget ? "present" : "late"}
            label={onTarget ? "Compliant" : "Below mandate"}
            size="sm"
          />
        </div>
      </div>
    );
  }
  return null;
};

const MONO_FONT = "var(--font-mono), ui-monospace, SFMono-Regular, monospace";

const DashboardAttendanceTrend: React.FC<DashboardAttendanceTrendProps> = ({
  data,
}) => {
  const [tokens, setTokens] = useState<ChartThemeTokens>(DEFAULT_TOKENS);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const syncTokens = () => setTokens(readChartTokens());
    syncTokens();

    const observer = new MutationObserver(syncTokens);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });

    const mql = window.matchMedia("(max-width: 639px)");
    const syncViewport = () => setIsMobile(mql.matches);
    syncViewport();
    mql.addEventListener("change", syncViewport);

    return () => {
      observer.disconnect();
      mql.removeEventListener("change", syncViewport);
    };
  }, []);

  const xTicks = useMemo(
    () => computeEvenTicks(data, isMobile ? 3 : 6),
    [data, isMobile]
  );

  return (
    <div className="w-full h-full min-h-[240px]">
      <ResponsiveContainer width="100%" height="100%" minHeight={240}>
        <AreaChart
          data={data}
          margin={{ top: 14, right: 28, left: -12, bottom: 4 }}
        >
          <defs>
            <linearGradient
              id="civicAttendanceGradient"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={tokens.primary} stopOpacity={0.22} />
              <stop offset="100%" stopColor={tokens.primary} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          {/* Shaded below-75% mandate risk band */}
          <ReferenceArea
            y1={0}
            y2={75}
            fill={tokens.riskBand}
            fillOpacity={0.045}
            ifOverflow="extendDomain"
          />
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke={tokens.border}
          />
          <XAxis
            dataKey="date"
            ticks={xTicks}
            tickFormatter={formatAxisDate}
            tick={{
              fontSize: 11,
              fill: tokens.inkMuted,
              fontFamily: MONO_FONT,
            }}
            axisLine={{ stroke: tokens.border }}
            tickLine={false}
            dy={6}
            padding={{ left: 8, right: 12 }}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tick={{
              fontSize: 11,
              fill: tokens.inkMuted,
              fontFamily: MONO_FONT,
            }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip
            content={<CustomTooltip />}
            cursor={{ stroke: tokens.border, strokeDasharray: "3 3" }}
          />
          <ReferenceLine
            y={75}
            stroke={tokens.target}
            strokeDasharray="4 4"
            strokeWidth={1.5}
            label={{
              value: "75% Mandate",
              position: "insideTopRight",
              fill: tokens.target,
              fontSize: 11,
              fontFamily: MONO_FONT,
              fontWeight: 500,
            }}
          />
          <Area
            type="monotone"
            dataKey="rate"
            stroke={tokens.primary}
            strokeWidth={2}
            fill="url(#civicAttendanceGradient)"
            dot={false}
            activeDot={{
              r: 5,
              fill: tokens.primary,
              strokeWidth: 2,
              stroke: tokens.surface,
            }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export default DashboardAttendanceTrend;
