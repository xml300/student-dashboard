import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import {
  deriveSessionStatus,
  formatDuration,
  formatLedgerDate,
  formatLedgerTime,
} from "@/lib/format";
import ScheduleClient, { type ScheduleSessionItem } from "@/modules/schedule/components/ScheduleClient";

interface StudentScheduleResponse {
  enrolledCourses: Array<{ code: string; name: string }>;
  sessions: Array<{
    id: number;
    courseCode: string | null;
    courseName?: string | null;
    startedAt: string;
    endedAt: string | null;
    duration: number;
    status: string;
  }>;
}

export default function StudentSchedulePage() {
  const { data, loading, error } = useApi<StudentScheduleResponse>(
    () => api.get<StudentScheduleResponse>("schedule"),
    []
  );

  if (loading) {
    return (
      <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-[8px] border border-border bg-surface text-sm text-status-absent">
        {error || "Failed to load schedule."}
      </div>
    );
  }

  const courseNameByCode = new Map(
    data.enrolledCourses.map((c) => [c.code, c.name])
  );
  const nowMs = Date.now();

  const sessions: ScheduleSessionItem[] = data.sessions.map((s) => {
    const code = s.courseCode || "COURSE";
    return {
      id: s.id,
      courseCode: code,
      courseName: s.courseName || courseNameByCode.get(code) || code,
      startedAtIso: s.startedAt,
      dateLabel: formatLedgerDate(s.startedAt),
      timeLabel: formatLedgerTime(s.startedAt),
      dayBucket: formatLedgerDate(s.startedAt),
      durationLabel: formatDuration(s.duration),
      status: deriveSessionStatus(
        s.startedAt,
        s.endedAt,
        s.duration,
        s.status,
        nowMs
      ),
      myRecord: null,
    };
  });

  return (
    <ScheduleClient
      sessions={sessions}
      enrolledCourseCount={data.enrolledCourses.length}
    />
  );
}
