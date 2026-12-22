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

export function StudentNextClassKpiWidget() {
  const { data } = useApi<ScheduleSummary>(
    () => api.get<ScheduleSummary>("schedule/summary"),
    []
  );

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
      value={next ? formatLedgerTime(next.startedAt) : "—"}
      delta={next ? formatLedgerDate(next.startedAt) : undefined}
      context={
        next
          ? (next.courseCode && data?.courseNameByCode[next.courseCode]) ||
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
  const { data } = useApi<ScheduleSummary>(
    () => api.get<ScheduleSummary>("schedule/summary"),
    []
  );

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
      delta={next ? formatLedgerTime(next.startedAt) : undefined}
      tone="verified"
      context={next ? "Scheduled lecture start" : "No upcoming window set"}
      icon={<CalendarDays className="h-4 w-4" />}
      href="/schedule"
    />
  );
}
