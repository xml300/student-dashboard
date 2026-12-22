import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Radio,
} from "lucide-react";
import Link from "@/components/Link";
import { useApi } from "@/hooks/useApi";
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
  SessionStrip,
  StatusBadge,
  type SessionStripCell,
} from "@/components/CivicPrimitives";
import { fetchAttendanceCached } from "@/modules/attendance/utils/cache";

interface StudentAttendanceDashboard {
  attendanceRows: Array<{
    sessionId: number | null;
    record: number;
    courseCode?: string | null;
    startedAt?: string | null;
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

export function StudentAttendanceKpiWidget() {
  const { data } = useApi<StudentAttendanceDashboard>(
    () =>
      fetchAttendanceCached<StudentAttendanceDashboard>(
        "attendance/student/dashboard"
      ),
    []
  );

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
        rate === null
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
  const { data, loading } = useApi<StudentAttendanceDashboard>(
    () =>
      fetchAttendanceCached<StudentAttendanceDashboard>(
        "attendance/student/dashboard"
      ),
    []
  );

  if (loading || !data) return null;

  const recent = data.attendanceRows.slice(0, 6);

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
        <span className="font-mono-tabular text-xs text-muted-foreground">
          {data.attendanceRows.length} total
        </span>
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
  const { data } = useApi<StudentAttendanceDashboard>(
    () =>
      fetchAttendanceCached<StudentAttendanceDashboard>(
        "attendance/student/dashboard"
      ),
    []
  );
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
  const cells: SessionStripCell[] = courseSessions.slice(-12).map((s) => {
    const rec = recordBySession.get(s.id);
    if (rec !== undefined) {
      totalRecords += 1;
      if (rec === 1) attended += 1;
    }
    const st = deriveSessionStatus(
      s.startedAt,
      s.endedAt,
      s.duration,
      s.status,
      nowMs
    );
    return {
      id: String(s.id),
      status:
        rec === 1
          ? "present"
          : rec === 0 && st === "completed"
            ? "absent"
            : "upcoming",
      label: formatLedgerDate(s.startedAt),
    };
  });

  const pct = totalRecords > 0 ? Math.round((attended / totalRecords) * 100) : 0;

  return (
    <div className="space-y-2.5 pt-2">
      {totalRecords > 0 && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs font-mono-tabular">
            <span className="text-muted-foreground">Attendance</span>
            <span className="font-medium text-foreground">
              {pct}% ({attended}/{totalRecords})
            </span>
          </div>
          <ComplianceBar value={pct} size="sm" />
        </div>
      )}
      {cells.length > 0 && <SessionStrip cells={cells} maxCells={12} />}
      {liveSession && (
        <Link
          href={`/attendance/${liveSession.id}`}
          className="btn-primary inline-flex min-h-[38px] items-center gap-1.5 text-xs"
        >
          <Radio className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Check In Live</span>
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
  const { data } = useApi<StudentCourseAttendanceDetail>(
    () =>
      fetchAttendanceCached<StudentCourseAttendanceDetail>(
        `attendance/student/courses/${encodeURIComponent(courseId)}`
      ),
    [courseId]
  );

  const total = data?.attendance.length ?? 0;
  const attended = data?.attendance.filter((a) => a.record === 1).length ?? 0;
  const pct =
    data?.overview?.attendanceRate !== undefined
      ? Math.round(Number(data.overview.attendanceRate))
      : total > 0
        ? Math.round((attended / total) * 100)
        : 0;

  return (
    <KpiTile
      label="Your Attendance"
      value={data ? `${pct}%` : "—"}
      delta={data ? `${attended}/${total}` : undefined}
      tone={
        total === 0
          ? "default"
          : pct >= 75
            ? "present"
            : pct >= 50
              ? "late"
              : "absent"
      }
      context={
        total === 0
          ? "No recorded sessions yet"
          : pct >= 75
            ? "Meets 75% threshold"
            : "Below 75% threshold"
      }
      icon={<BarChart3 className="h-4 w-4" />}
    />
  );
}

export function StudentCourseAttendanceTab({ courseId }: { courseId: string }) {
  const { data, loading } = useApi<StudentCourseAttendanceDetail>(
    () =>
      fetchAttendanceCached<StudentCourseAttendanceDetail>(
        `attendance/student/courses/${encodeURIComponent(courseId)}`
      ),
    [courseId]
  );

  if (loading) {
    return (
      <div className="h-32 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  const records = data?.attendance ?? [];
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
        {records.map((rec) => (
          <li
            key={rec.recordId}
            className="px-5 py-3.5 flex items-center justify-between gap-3"
          >
            <div className="space-y-0.5">
              <p className="font-mono-tabular text-xs font-medium text-foreground">
                Session #{rec.sessionId ?? "—"}
              </p>
              <p className="font-mono-tabular text-xs text-muted-foreground">
                {formatLedgerDate(rec.sessionCreatedAt || rec.recordedAt)} ·{" "}
                {formatLedgerTime(rec.recordedAt || rec.sessionCreatedAt)}
              </p>
            </div>
            <StatusBadge
              status={rec.record === 1 ? "present" : "absent"}
              size="sm"
            />
          </li>
        ))}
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
      <div className="h-32 rounded-[8px] border border-border bg-surface animate-pulse" />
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
                  {formatLedgerTime(session.startedAt)} ·{" "}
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
