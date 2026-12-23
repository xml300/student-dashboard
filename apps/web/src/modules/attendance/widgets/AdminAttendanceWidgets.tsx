import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Radio,
} from "lucide-react";
import type { AttendanceTrendPoint, TrendRange } from "@attendiq/shared";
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
  StatusBadge,
} from "@/components/CivicPrimitives";
import DashboardAttendanceTrendLoader from "@/modules/attendance/components/DashboardAttendanceTrendLoader";
import { fetchAttendanceCached } from "@/modules/attendance/utils/cache";

interface AdminAttendanceOverview {
  scope: "admin" | "staff";
  attendance: { formatted: string; numeric: number | null };
  trendData: Record<TrendRange, AttendanceTrendPoint[]>;
  sessionsHeldCount: number;
}

interface AdminCoursesAttendanceSummary {
  byCourse: Record<
    string,
    { sessionsCount: number; attendanceRate: number | null }
  >;
}

interface AdminCourseAttendanceDetail {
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
  }>;
}

function KpiSkeleton() {
  return (
    <div className="border-border p-3 sm:p-4 lg:p-5 space-y-2.5">
      <div className="h-3.5 w-24 rounded-[4px] bg-surface-muted animate-pulse" />
      <div className="h-8 w-16 rounded-[4px] bg-surface-muted animate-pulse" />
      <div className="h-3 w-28 rounded-[4px] bg-surface-muted animate-pulse" />
    </div>
  );
}

export function AdminAttendanceKpiWidget() {
  const { data, loading, error } = useApi<AdminAttendanceOverview>(
    () =>
      fetchAttendanceCached<AdminAttendanceOverview>(
        "admin/attendance/overview"
      ),
    []
  );

  if (loading) {
    return <KpiSkeleton />;
  }

  const num = data?.attendance.numeric ?? null;
  return (
    <KpiTile
      label="Attendance Rate"
      value={data ? data.attendance.formatted : "—"}
      context={
        error || !data
          ? "Unavailable"
          : `${data.sessionsHeldCount} recorded sessions`
      }
      tone={
        num === null
          ? "default"
          : num >= 75
            ? "present"
            : num >= 50
              ? "late"
              : "absent"
      }
      icon={<CheckCircle2 className="h-4 w-4" />}
    />
  );
}

export function AdminAttendanceTrendPanel() {
  const { data, loading, error, refetch } = useApi<AdminAttendanceOverview>(
    () =>
      fetchAttendanceCached<AdminAttendanceOverview>(
        "admin/attendance/overview"
      ),
    []
  );

  return (
    <DashboardAttendanceTrendLoader
      initialDataByRange={data?.trendData}
      defaultRange="monthly"
      externalLoading={loading}
      externalError={error}
      onRetry={() => void refetch()}
    />
  );
}

export function AdminProfileSessionsStat() {
  const { data, loading } = useApi<AdminAttendanceOverview>(
    () =>
      fetchAttendanceCached<AdminAttendanceOverview>(
        "admin/attendance/overview"
      ),
    []
  );

  if (loading) {
    return <KpiSkeleton />;
  }

  return (
    <KpiTile
      label="Lecture Sessions"
      value={data ? data.sessionsHeldCount : "—"}
      icon={<CalendarClock className="h-4 w-4" />}
    />
  );
}

export function AdminCoursesAttendanceKpis({
  courseIds,
}: {
  courseIds: string[];
  isAdmin: boolean;
}) {
  const { data, loading, error } = useApi<AdminCoursesAttendanceSummary>(
    () =>
      fetchAttendanceCached<AdminCoursesAttendanceSummary>(
        "admin/attendance/courses/summary"
      ),
    []
  );

  if (loading) {
    return (
      <>
        <KpiSkeleton />
        <KpiSkeleton />
      </>
    );
  }

  const entries = courseIds
    .map((id) => data?.byCourse[id])
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  const totalSessions = entries.reduce((acc, e) => acc + e.sessionsCount, 0);
  const rated = entries.filter((e) => e.attendanceRate !== null);
  const avgRate =
    rated.length > 0
      ? Math.round(
          rated.reduce((acc, e) => acc + (e.attendanceRate ?? 0), 0) /
            rated.length
        )
      : null;

  return (
    <>
      <KpiTile
        label="Lecture Sessions"
        value={data ? totalSessions : "—"}
        context={error || !data ? "Unavailable" : "Recorded across listed courses"}
        icon={<CalendarClock className="h-4 w-4" />}
      />
      <KpiTile
        label="Avg Attendance"
        value={avgRate !== null ? `${avgRate}%` : "—"}
        context={
          error || !data
            ? "Unavailable"
            : rated.length > 0
              ? `${rated.length} courses with logs`
              : "No logs yet"
        }
        tone={
          avgRate === null
            ? "default"
            : avgRate >= 75
              ? "present"
              : avgRate >= 50
                ? "late"
                : "absent"
        }
        icon={<CheckCircle2 className="h-4 w-4" />}
      />
    </>
  );
}

export function AdminCourseAttendanceMeta({
  courseId,
  layout,
}: {
  courseId: string;
  layout: "grid" | "table";
}) {
  const { data } = useApi<AdminCoursesAttendanceSummary>(
    () =>
      fetchAttendanceCached<AdminCoursesAttendanceSummary>(
        "admin/attendance/courses/summary"
      ),
    []
  );

  const stats = data?.byCourse[courseId];
  if (!stats) return null;

  if (layout === "table") {
    return (
      <div className="flex items-center gap-3 mt-1 font-mono-tabular text-[11px] text-muted-foreground">
        <span>{stats.sessionsCount} sessions</span>
        {stats.attendanceRate !== null && (
          <span>{Math.round(stats.attendanceRate)}% attendance</span>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1.5 pt-2">
      <div className="flex items-center justify-between text-xs font-mono-tabular text-muted-foreground">
        <span>{stats.sessionsCount} sessions</span>
        <span>
          {stats.attendanceRate !== null
            ? `${Math.round(stats.attendanceRate)}%`
            : "No logs"}
        </span>
      </div>
      {stats.attendanceRate !== null && (
        <ComplianceBar value={stats.attendanceRate} size="sm" />
      )}
    </div>
  );
}

export async function resolveAdminCourseAttendanceExportRows(
  courseIds: string[]
): Promise<Record<string, Array<string | number | null | undefined>>> {
  const data = await fetchAttendanceCached<AdminCoursesAttendanceSummary>(
    "admin/attendance/courses/summary"
  );
  const out: Record<string, Array<string | number | null | undefined>> = {};
  for (const id of courseIds) {
    const row = data.byCourse[id];
    out[id] = [
      row ? row.sessionsCount : 0,
      row && row.attendanceRate !== null ? Math.round(row.attendanceRate) : "N/A",
    ];
  }
  return out;
}

export function AdminCourseLiveSessionAction({
  courseId,
}: {
  courseId: string;
  isAdmin: boolean;
}) {
  return (
    <Link
      href={`/admin/courses/${encodeURIComponent(courseId)}/attendance`}
      className="btn-primary inline-flex min-h-[44px] items-center justify-center gap-2"
    >
      <Radio className="h-4 w-4" aria-hidden="true" />
      <span>Live Attendance</span>
    </Link>
  );
}

export function AdminCourseAttendanceOverviewPanel({
  courseId,
}: {
  courseId: string;
  isAdmin: boolean;
}) {
  const { data, loading } = useApi<AdminCourseAttendanceDetail>(
    () =>
      fetchAttendanceCached<AdminCourseAttendanceDetail>(
        `admin/attendance/courses/${encodeURIComponent(courseId)}`
      ),
    [courseId]
  );

  if (loading || !data) return null;

  const rate = Math.round(Number(data.overview?.attendanceRate ?? 0));

  return (
    <section className="ledger-surface p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-[0.06em] text-muted-foreground">
          <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Attendance Overview</span>
        </div>
        <Link
          href={`/admin/courses/${encodeURIComponent(courseId)}/attendance`}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <span>Manage Live Roll</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <p className="text-xs text-muted-foreground">Average Rate</p>
          <p className="font-mono-tabular text-2xl font-semibold text-foreground mt-1">
            {data.sessions.length > 0 ? `${rate}%` : "—"}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Total Sessions</p>
          <p className="font-mono-tabular text-2xl font-semibold text-foreground mt-1">
            {data.sessions.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Last Session</p>
          <p className="font-mono-tabular text-sm font-medium text-foreground mt-2">
            {data.overview?.lastAttendance || "—"}
          </p>
        </div>
      </div>
    </section>
  );
}

export function AdminCourseSessionsTab({ courseId }: { courseId: string }) {
  const { data, loading, error, refetch } = useApi<AdminCourseAttendanceDetail>(
    () =>
      fetchAttendanceCached<AdminCourseAttendanceDetail>(
        `admin/attendance/courses/${encodeURIComponent(courseId)}`
      ),
    [courseId]
  );

  if (loading) {
    return (
      <div className="ledger-surface p-5 space-y-3">
        <div className="h-5 w-44 rounded-[4px] bg-surface-muted animate-pulse" />
        <div className="h-14 rounded-[6px] bg-surface-muted animate-pulse" />
        <div className="h-14 rounded-[6px] bg-surface-muted animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <EmptyState
        compact
        icon={<CalendarClock className="h-5 w-5" />}
        title="Unable to load lecture sessions"
        description={error || "Session history could not be loaded."}
        action={
          <button
            type="button"
            onClick={() => void refetch()}
            className="btn-secondary min-h-[40px] text-xs"
          >
            Retry
          </button>
        }
      />
    );
  }

  const sessions = data.sessions ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-medium text-foreground">
          Lecture Sessions ({sessions.length})
        </h2>
        <Link
          href={`/admin/courses/${encodeURIComponent(courseId)}/attendance`}
          className="btn-primary inline-flex min-h-[40px] items-center gap-1.5 text-xs"
        >
          <Radio className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Open Live Roll</span>
        </Link>
      </div>

      {sessions.length === 0 ? (
        <EmptyState
          compact
          icon={<CalendarClock className="h-5 w-5" />}
          title="No lecture sessions recorded"
          description="Start a live attendance session to begin recording."
        />
      ) : (
        <section className="ledger-surface overflow-hidden">
          <ul className="divide-y divide-border">
            {sessions.map((s) => {
              const status = deriveSessionStatus(
                s.startedAt,
                s.endedAt,
                s.duration,
                s.status
              );
              return (
                <li
                  key={s.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-muted/40 ledger-motion"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-xs font-medium text-foreground">
                        Session #{s.id}
                      </span>
                      <StatusBadge status={status} size="sm" />
                    </div>
                    <p className="font-mono-tabular text-xs text-muted-foreground">
                      {formatLedgerDate(s.startedAt)} ·{" "}
                      {formatLedgerTime(s.startedAt)} UTC ·{" "}
                      {formatDuration(s.duration)}
                    </p>
                  </div>
                  <Link
                    href={`/admin/courses/${encodeURIComponent(courseId)}/sessions/${s.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <span>Inspect Roll</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

export function RosterAttendedCell({
  courseId,
  studentId,
}: {
  courseId: string;
  studentId: number;
}) {
  const { data, loading } = useApi<AdminCourseAttendanceDetail>(
    () =>
      fetchAttendanceCached<AdminCourseAttendanceDetail>(
        `admin/attendance/courses/${encodeURIComponent(courseId)}`
      ),
    [courseId]
  );

  if (loading) {
    return (
      <span className="inline-block h-4 w-10 rounded bg-surface-muted animate-pulse" />
    );
  }

  if (!data) {
    return (
      <span className="font-mono-tabular text-xs text-muted-foreground">
        No records
      </span>
    );
  }

  const totalSessions = data.sessions.length;
  const attended = data.attendance.filter(
    (a) => a.studentId === studentId && (a.record === 1 || a.record === 3)
  ).length;

  return (
    <span className="font-mono-tabular text-xs text-muted-foreground">
      {attended} / {totalSessions}
    </span>
  );
}

export function RosterRateCell({
  courseId,
  studentId,
}: {
  courseId: string;
  studentId: number;
}) {
  const { data, loading } = useApi<AdminCourseAttendanceDetail>(
    () =>
      fetchAttendanceCached<AdminCourseAttendanceDetail>(
        `admin/attendance/courses/${encodeURIComponent(courseId)}`
      ),
    [courseId]
  );

  if (loading) {
    return (
      <span className="inline-block h-5 w-12 rounded bg-surface-muted animate-pulse" />
    );
  }

  if (!data || data.sessions.length === 0) {
    return <StatusBadge status="inactive" label="No records" size="sm" />;
  }

  const studentRecords = data.attendance.filter(
    (a) => a.studentId === studentId
  );
  if (studentRecords.length === 0) {
    return <StatusBadge status="inactive" label="No records" size="sm" />;
  }

  const attended = studentRecords.filter(
    (a) => a.record === 1 || a.record === 3
  ).length;
  const pct = Math.round((attended / data.sessions.length) * 100);
  if (pct >= 75) return <StatusBadge status="present" label={`${pct}%`} size="sm" />;
  if (pct >= 50) return <StatusBadge status="late" label={`${pct}%`} size="sm" />;
  return <StatusBadge status="absent" label={`${pct}%`} size="sm" />;
}
