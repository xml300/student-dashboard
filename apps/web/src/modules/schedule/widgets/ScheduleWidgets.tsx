import { CalendarDays } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import {
  deriveSessionStatus,
  formatLedgerDate,
  formatLedgerTime,
} from "@/utils/format";
import { KpiTile } from "@/components/CivicPrimitives";

interface ScheduleSummary {
  sessions: Array<{
    id: number;
    courseCode: string | null;
    startedAt: string;
    endedAt: string | null;
    duration: number;
    status: string;
  }>;
  courseNameByCode: Record<string, string>;
}

function KpiTileSkeleton() {
  return (
    <div className="border-border p-3 sm:p-4 lg:p-5 space-y-2.5">
      <div className="h-3.5 w-24 rounded-[4px] bg-surface-muted animate-pulse" />
      <div className="h-8 w-16 rounded-[4px] bg-surface-muted animate-pulse" />
      <div className="h-3 w-28 rounded-[4px] bg-surface-muted animate-pulse" />
    </div>
  );
}

export function StudentNextClassKpiWidget() {
  const { data, loading } = useApi<ScheduleSummary>(
    () => api.get<ScheduleSummary>("schedule/summary"),
    []
  );

  if (loading) {
    return <KpiTileSkeleton />;
  }

  const nowMs = Date.now();
  const upcoming = (data?.sessions ?? [])
    .filter(
      (s) =>
        deriveSessionStatus(s.startedAt, s.endedAt, s.duration, s.status, nowMs) ===
        "scheduled"
    )
    .sort(
      (a, b) =>
        new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
    );

  const next = upcoming[0];

  return (
    <KpiTile
      label="Next Class"
      value={next ? `${formatLedgerTime(next.startedAt)} UTC` : "—"}
      delta={next ? formatLedgerDate(next.startedAt) : undefined}
      context={
        !data
          ? "Unavailable"
          : next
            ? (next.courseCode && data.courseNameByCode[next.courseCode]) ||
              next.courseCode ||
              "Scheduled session"
            : "No upcoming classes"
      }
      tone={next ? "verified" : "default"}
      icon={<CalendarDays className="h-4 w-4" />}
      href="/schedule"
    />
  );
}

export function CourseNextSessionKpiWidget({ courseId }: { courseId: string }) {
  const { data, loading } = useApi<ScheduleSummary>(
    () => api.get<ScheduleSummary>("schedule/summary"),
    []
  );

  if (loading) {
    return <KpiTileSkeleton />;
  }

  const nowMs = Date.now();
  const upcoming = (data?.sessions ?? [])
    .filter(
      (s) =>
        s.courseCode === courseId &&
        deriveSessionStatus(s.startedAt, s.endedAt, s.duration, s.status, nowMs) ===
          "scheduled"
    )
    .sort(
      (a, b) =>
        new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
    );

  const next = upcoming[0];

  return (
    <KpiTile
      label="Next Session"
      value={next ? formatLedgerDate(next.startedAt) : "—"}
      delta={next ? `${formatLedgerTime(next.startedAt)} UTC` : undefined}
      tone="verified"
      context={
        !data
          ? "Unavailable"
          : next
            ? "Scheduled lecture start"
            : "No upcoming window set"
      }
      icon={<CalendarDays className="h-4 w-4" />}
      href="/schedule"
    />
  );
}
