import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Radio,
} from "lucide-react";
import Link from "@/components/Link";
import { useApi } from "@/hooks/useApi";
import { useSlotRegistry } from "@/hooks/useSlots";
import {
  deriveSessionStatus,
  formatDuration,
  formatLedgerDate,
  formatLedgerTime,
} from "@/utils/format";
import {
  ComplianceBar,
  EmptyState,
  KpiTile,
  StatusBadge,
} from "@/components/CivicPrimitives";
import { fetchAttendanceCached } from "@/modules/attendance/utils/cache";

interface StudentAttendanceDashboard {
  attendanceRows: Array<{
    id?: number;
    sessionId: number | null;
    record: number;
    courseCode?: string | null;
    startedAt?: string | null;
    recordedAt?: string | null;
  }>;
  sessions: Array<{
    id: number;
    courseCode: string | null;
    startedAt: string;
    endedAt: string | null;
    duration: number;
    status: string;
  }>;
  courseNames?: Record<string, string>;
}

interface StudentCourseAttendanceDetail {
  overview: {
    attendanceRate?: number;
    lastAttendance?: string | null;
    nextSession?: string | null;
  } | null;
  sessions: Array<{
    id: number;
    startedAt: string;
    endedAt: string | null;
    duration: number;
    status: string;
  }>;
  attendance: Array<{
    recordId: number;
    sessionId: number | null;
    studentId: number | null;
    record: number | null;
    recordedAt: string | null;
    sessionCreatedAt: string | null;
  }>;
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

export function StudentAttendanceKpiWidget() {
  const { data, loading } = useApi<StudentAttendanceDashboard>(
    () =>
      fetchAttendanceCached<StudentAttendanceDashboard>(
        "attendance/student/dashboard"
      ),
    []
  );

  if (loading) {
    return <KpiTileSkeleton />;
  }

  const total = data?.attendanceRows.length ?? 0;
  const attended =
    data?.attendanceRows.filter((r) => r.record === 1).length ?? 0;
  const rate = total > 0 ? Math.round((attended / total) * 100) : null;

  return (
    <KpiTile
      label="Attendance Rate"
      value={rate !== null ? `${rate}%` : "—"}
      delta={total > 0 ? `${attended}/${total} sessions` : undefined}
      context={
        !data
          ? "Unavailable"
          : rate === null
            ? "No recorded sessions yet"
            : rate >= 75
              ? "Meets 75% threshold"
              : "Below 75% threshold"
      }
      tone={
        rate === null
          ? "default"
          : rate >= 75
            ? "present"
            : rate >= 50
              ? "late"
              : "absent"
      }
      icon={<CheckCircle2 className="h-4 w-4" />}
    />
  );
}

export function StudentAttendanceHeroWidget() {
  const { data } = useApi<StudentAttendanceDashboard>(
    () =>
      fetchAttendanceCached<StudentAttendanceDashboard>(
        "attendance/student/dashboard"
      ),
    []
  );

  if (!data) return null;
  const nowMs = Date.now();
  const liveSession = data.sessions.find(
    (s) =>
      deriveSessionStatus(s.startedAt, s.endedAt, s.duration, s.status, nowMs) ===
      "live"
  );
  if (!liveSession) return null;

  const courseName =
    (liveSession.courseCode && data.courseNames?.[liveSession.courseCode]) ||
    liveSession.courseCode ||
    "Live Session";

  return (
    <section className="rounded-[8px] border border-primary/30 bg-primary-soft/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <StatusBadge status="live" label="Live Check-In Open" size="sm" />
          {liveSession.courseCode && (
            <span className="font-mono-tabular text-xs font-medium text-primary">
              {liveSession.courseCode}
            </span>
          )}
        </div>
        <h2 className="font-display text-xl font-medium text-foreground">
          {courseName}
        </h2>
        <p className="text-xs text-muted-foreground font-mono-tabular">
          Started {formatLedgerTime(liveSession.startedAt)} UTC ·{" "}
          {formatDuration(liveSession.duration)}
        </p>
      </div>

      <Link
        href={`/attendance/${liveSession.id}`}
        className="btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 shrink-0"
      >
        <Radio className="h-4 w-4" aria-hidden="true" />
        <span>Check In Now</span>
      </Link>
    </section>
  );
}

export function StudentRecentAttendanceWidget() {
  const { isEnabled } = useSlotRegistry();
  const hasActivities = isEnabled("activities");
  const hasSchedule = isEnabled("schedule");

  const { data, loading } = useApi<StudentAttendanceDashboard>(
    () =>
      fetchAttendanceCached<StudentAttendanceDashboard>(
        "attendance/student/dashboard"
      ),
    []
  );

  if (loading || !data) return null;

  const recent = data.attendanceRows.slice(0, 6);
  const viewAllHref = hasActivities
    ? "/activities"
    : hasSchedule
      ? "/schedule"
      : null;

  return (
    <section className="ledger-surface overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-surface-muted/50 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-medium text-foreground">
            Recent Attendance
          </h2>
          <p className="text-xs text-muted-foreground">
            Your latest verified lecture check-ins.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono-tabular text-xs text-muted-foreground whitespace-nowrap">
            {data.attendanceRows.length} total
          </span>
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap shrink-0"
            >
              <span>View all</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {recent.length === 0 ? (
        <div className="p-6">
          <EmptyState
            compact
            icon={<ClipboardCheck className="h-5 w-5" />}
            title="No attendance records yet"
            description="Your session check-ins will appear here."
          />
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {recent.map((row, idx) => (
            <li
              key={`${row.sessionId ?? idx}-${idx}`}
              className="px-5 py-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  {row.courseCode || `Session #${row.sessionId ?? "—"}`}
                </p>
                <p className="font-mono-tabular text-xs text-muted-foreground">
                  {formatLedgerDate(row.startedAt)}
                </p>
              </div>
              <StatusBadge
                status={row.record === 1 ? "present" : "absent"}
                size="sm"
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function StudentProfileAttendanceStat() {
  const { data, loading } = useApi<StudentAttendanceDashboard>(
    () =>
      fetchAttendanceCached<StudentAttendanceDashboard>(
        "attendance/student/dashboard"
      ),
    []
  );

  if (loading) {
    return <KpiTileSkeleton />;
  }

  const total = data?.attendanceRows.length ?? 0;
  const attended =
    data?.attendanceRows.filter((r) => r.record === 1).length ?? 0;
  const rate = total > 0 ? Math.round((attended / total) * 100) : null;

  return (
    <KpiTile
      label="Overall Attendance"
      value={rate !== null ? `${rate}%` : "—"}
      delta={total > 0 ? `${attended}/${total} recorded` : undefined}
      tone={rate === null ? "default" : rate >= 75 ? "present" : "late"}
      icon={<BarChart3 className="h-4 w-4" />}
    />
  );
}

export function StudentCourseAttendanceMeta({
  courseId,
}: {
  courseId: string;
  courseStatus: string;
}) {
  const { data } = useApi<StudentAttendanceDashboard>(
    () =>
      fetchAttendanceCached<StudentAttendanceDashboard>(
        "attendance/student/courses/summary"
      ),
    []
  );

  if (!data) return null;

  const nowMs = Date.now();
  const courseSessions = data.sessions.filter((s) => s.courseCode === courseId);
  const recordBySession = new Map<number, number>();
  for (const r of data.attendanceRows) {
    if (r.sessionId !== null) recordBySession.set(r.sessionId, r.record);
  }

  const liveSession = courseSessions.find(
    (s) =>
      deriveSessionStatus(s.startedAt, s.endedAt, s.duration, s.status, nowMs) ===
      "live"
  );

  let attended = 0;
  let totalRecords = 0;
  for (const s of courseSessions) {
    const rec = recordBySession.get(s.id);
    if (rec !== undefined) {
      totalRecords += 1;
      if (rec === 1) attended += 1;
    }
  }

  const pct = totalRecords > 0 ? Math.round((attended / totalRecords) * 100) : 0;

  if (totalRecords === 0 && !liveSession) return null;

  return (
    <div className="space-y-2 pt-1 w-full">
      {totalRecords > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-3 text-xs font-mono-tabular">
            <span className="text-muted-foreground">Attendance</span>
            <span className="font-medium text-foreground whitespace-nowrap">
              {pct}% ({attended}/{totalRecords})
            </span>
          </div>
          <ComplianceBar value={pct} size="sm" />
        </div>
      )}
      {liveSession && (
        <Link
          href={`/attendance/${liveSession.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline underline-offset-4 py-1"
        >
          <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Live session · Check in</span>
          <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export function StudentCourseCheckInAction({ courseId }: { courseId: string }) {
  const { data } = useApi<StudentCourseAttendanceDetail>(
    () =>
      fetchAttendanceCached<StudentCourseAttendanceDetail>(
        `attendance/student/courses/${encodeURIComponent(courseId)}`
      ),
    [courseId]
  );

  if (!data) return null;
  const nowMs = Date.now();
  const liveSession = data.sessions.find(
    (s) =>
      deriveSessionStatus(s.startedAt, s.endedAt, s.duration, s.status, nowMs) ===
      "live"
  );
  if (!liveSession) return null;

  return (
    <Link
      href={`/attendance/${liveSession.id}`}
      className="btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 shrink-0"
    >
      <Radio className="h-4 w-4" aria-hidden="true" />
      <span>Check In Now</span>
    </Link>
  );
}

export function StudentCourseAttendanceKpi({ courseId }: { courseId: string }) {
  const { data, loading } = useApi<StudentAttendanceDashboard>(
    () =>
      fetchAttendanceCached<StudentAttendanceDashboard>(
        "attendance/student/courses/summary"
      ),
    []
  );

  if (loading) {
    return <KpiTileSkeleton />;
  }

  const rows = (data?.attendanceRows ?? []).filter(
    (r) => r.courseCode === courseId
  );
  const total = rows.length;
  const attended = rows.filter((a) => a.record === 1).length;
  const pct = total > 0 ? Math.round((attended / total) * 100) : null;

  return (
    <KpiTile
      label="Your Attendance"
      value={pct !== null ? `${pct}%` : "—"}
      delta={total > 0 ? `${attended}/${total}` : undefined}
      tone={
        pct === null
          ? "default"
          : pct >= 75
            ? "present"
            : pct >= 50
              ? "late"
              : "absent"
      }
      context={
        !data
          ? "Unavailable"
          : total === 0
            ? "No recorded sessions yet"
            : pct !== null && pct >= 75
              ? "Meets 75% threshold"
              : "Below 75% threshold"
      }
      icon={<BarChart3 className="h-4 w-4" />}
    />
  );
}

export function StudentCourseAttendanceTab({ courseId }: { courseId: string }) {
  const { data, loading, error } = useApi<StudentAttendanceDashboard>(
    () =>
      fetchAttendanceCached<StudentAttendanceDashboard>(
        "attendance/student/courses/summary"
      ),
    []
  );

  if (loading) {
    return (
      <div className="ledger-surface p-5 space-y-3">
        <div className="h-5 w-40 rounded-[4px] bg-surface-muted animate-pulse" />
        <div className="h-12 rounded-[6px] bg-surface-muted animate-pulse" />
        <div className="h-12 rounded-[6px] bg-surface-muted animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <EmptyState
        icon={<ClipboardCheck className="h-5 w-5" />}
        title="Unable to load attendance history"
        description={error || "Please try refreshing the page."}
      />
    );
  }

  const records = data.attendanceRows.filter((r) => r.courseCode === courseId);
  if (records.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardCheck className="h-5 w-5" />}
        title="No attendance records yet"
        description="Your attendance records for this course will appear here."
      />
    );
  }

  return (
    <section className="ledger-surface overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-surface-muted flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-medium text-foreground">
          Attendance History
        </h3>
        <span className="font-mono-tabular text-xs text-muted-foreground">
          {records.length} {records.length === 1 ? "record" : "records"}
        </span>
      </div>
      <ul className="divide-y divide-border">
        {records.map((rec, idx) => {
          const status =
            rec.record === 1
              ? "present"
              : rec.record === 3
                ? "late"
                : rec.record === 2
                  ? "excused"
                  : "absent";
          return (
            <li
              key={rec.id ?? `${rec.sessionId ?? "row"}-${idx}`}
              className="px-5 py-3.5 flex items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <p className="font-mono-tabular text-xs font-medium text-foreground">
                  Session #{rec.sessionId ?? "—"}
                </p>
                <p className="font-mono-tabular text-xs text-muted-foreground">
                  {formatLedgerDate(rec.startedAt || rec.recordedAt)} ·{" "}
                  {formatLedgerTime(rec.recordedAt || rec.startedAt)} UTC
                </p>
              </div>
              <StatusBadge status={status} size="sm" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function StudentCourseSessionsTab({ courseId }: { courseId: string }) {
  const { data, loading } = useApi<StudentCourseAttendanceDetail>(
    () =>
      fetchAttendanceCached<StudentCourseAttendanceDetail>(
        `attendance/student/courses/${encodeURIComponent(courseId)}`
      ),
    [courseId]
  );

  if (loading) {
    return (
      <div className="ledger-surface p-5 space-y-3">
        <div className="h-5 w-40 rounded-[4px] bg-surface-muted animate-pulse" />
        <div className="h-12 rounded-[6px] bg-surface-muted animate-pulse" />
        <div className="h-12 rounded-[6px] bg-surface-muted animate-pulse" />
      </div>
    );
  }

  const sessions = data?.sessions ?? [];
  if (sessions.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-5 w-5" />}
        title="No lecture sessions yet"
        description="Scheduled and completed lecture sessions for this course will appear here."
      />
    );
  }

  const nowMs = Date.now();
  return (
    <section className="ledger-surface overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-surface-muted flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-medium text-foreground">
          Lecture Sessions
        </h3>
        <span className="font-mono-tabular text-xs text-muted-foreground">
          {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
        </span>
      </div>

      <ul className="divide-y divide-border">
        {sessions.map((session) => {
          const status = deriveSessionStatus(
            session.startedAt,
            session.endedAt,
            session.duration,
            session.status,
            nowMs
          );
          return (
            <li
              key={session.id}
              className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-muted/40 ledger-motion"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono-tabular text-xs font-medium text-foreground">
                    Session #{session.id}
                  </span>
                  <StatusBadge status={status} size="sm" />
                </div>
                <p className="font-mono-tabular text-xs text-muted-foreground">
                  {formatLedgerDate(session.startedAt)} ·{" "}
                  {formatLedgerTime(session.startedAt)} UTC ·{" "}
                  {formatDuration(session.duration)}
                </p>
              </div>

              {status === "live" && (
                <Link
                  href={`/attendance/${session.id}`}
                  className="btn-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 text-xs shrink-0"
                >
                  <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Check In</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
