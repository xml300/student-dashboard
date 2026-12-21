import Link from "@/components/Link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Radio,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { MODULES } from "@/lib/features";
import { useApi } from "@/lib/useApi";
import {
  EmptyState,
  KpiStrip,
  LedgerRow,
  SectionHeader,
  SessionStrip,
  StatusBadge,
  type KpiStripItem,
  type SessionStripCell,
} from "@/components/CivicPrimitives";
import {
  deriveSessionStatus,
  formatDuration,
  formatLedgerDate,
  formatLedgerTime,
  formatSemester,
} from "@/lib/format";

interface StudentOverviewResponse {
  enrolledCourses: Array<{
    code: string;
    name: string;
    desc: string;
    unit: number;
    semester: number;
    status: string;
  }>;
  device: {
    id: number;
    uuid: string;
    type: string | null;
    status: string;
    authorizedAt: string | null;
  } | null;
  attendanceRows: Array<{
    recordId?: number;
    sessionId: number | null;
    record: number;
    recordedAt: string | null;
    courseCode?: string | null;
    courseName?: string | null;
    startedAt?: string | null;
  }>;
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

const HAS_DASHBOARD_MODULES =
  MODULES.attendance || MODULES.courses || MODULES.schedule || MODULES.devices;

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const { data, loading, error } = useApi<StudentOverviewResponse | null>(
    () =>
      HAS_DASHBOARD_MODULES
        ? api.get<StudentOverviewResponse>("dashboard/overview")
        : Promise.resolve(null),
    []
  );

  const studentLabel = user?.matricNo || user?.name || "Student";

  if (!HAS_DASHBOARD_MODULES) {
    return (
      <div className="space-y-6">
        <SectionHeader
          eyebrow="Student Ledger"
          folio={`TERM ${new Date().getFullYear()} · ${studentLabel}`}
          title={`Welcome back, ${user?.name || "Student"}`}
          subtitle="Your student portal account is active."
          headingLevel="h1"
          bordered
        />
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No feature modules enabled"
          description="All academic and attendance modules are currently disabled for this workspace. You can still manage your profile and settings."
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-20 rounded-[8px] border border-border bg-surface animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-[8px] border border-border bg-surface animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <EmptyState
        icon={<BookOpen className="h-5 w-5" />}
        title="Unable to load student ledger"
        description={error || "No student record linked."}
      />
    );
  }

  const { enrolledCourses, device, attendanceRows, sessions } = data;
  const recordBySession = new Map<number, number>();
  for (const r of attendanceRows) {
    if (r.sessionId !== null) recordBySession.set(r.sessionId, r.record);
  }

  const nowMs = Date.now();
  const activeSessions = sessions.filter(
    (s) =>
      deriveSessionStatus(s.startedAt, s.endedAt, s.duration, s.status, nowMs) ===
      "live"
  );
  const upcomingSessions = sessions
    .filter(
      (s) =>
        deriveSessionStatus(s.startedAt, s.endedAt, s.duration, s.status, nowMs) ===
        "scheduled"
    )
    .sort(
      (a, b) =>
        new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
    );

  const activeByCourse = new Map<string, number>();
  for (const s of activeSessions) {
    if (s.courseCode && !activeByCourse.has(s.courseCode)) {
      activeByCourse.set(s.courseCode, s.id);
    }
  }

  const sessionsByCourse = new Map<string, typeof sessions>();
  for (const s of [...sessions].reverse()) {
    if (!s.courseCode) continue;
    const list = sessionsByCourse.get(s.courseCode) ?? [];
    list.push(s);
    sessionsByCourse.set(s.courseCode, list);
  }

  const totalMarked = attendanceRows.length;
  const verifiedCheckIns = attendanceRows.filter((r) => r.record === 1).length;
  const attendanceRate =
    totalMarked > 0 ? Math.round((verifiedCheckIns / totalMarked) * 100) : 0;

  const heroSession =
    activeSessions[0] ?? upcomingSessions[0] ?? sessions[0] ?? null;
  const heroStatus = heroSession
    ? deriveSessionStatus(
        heroSession.startedAt,
        heroSession.endedAt,
        heroSession.duration,
        heroSession.status,
        nowMs
      )
    : null;

  const kpiItems: KpiStripItem[] = [];
  if (MODULES.attendance) {
    kpiItems.push({
      label: "Attendance Rate",
      value: `${attendanceRate}%`,
      delta:
        totalMarked > 0
          ? `${verifiedCheckIns}/${totalMarked} verified`
          : "No records yet",
      tone:
        attendanceRate >= 75
          ? "present"
          : totalMarked === 0
            ? "default"
            : "late",
      icon: <ClipboardCheck className="h-4 w-4" />,
    });
  }
  if (MODULES.courses) {
    kpiItems.push({
      label: "Enrolled Courses",
      value: enrolledCourses.length,
      delta: MODULES.attendance ? `${activeSessions.length} live now` : undefined,
      tone:
        MODULES.attendance && activeSessions.length > 0 ? "verified" : "default",
      icon: <BookOpen className="h-4 w-4" />,
    });
  }
  if (MODULES.schedule) {
    kpiItems.push({
      label: "Upcoming Sessions",
      value: upcomingSessions.length,
      delta: upcomingSessions[0]
        ? formatLedgerDate(upcomingSessions[0].startedAt)
        : "None scheduled",
      icon: <CalendarDays className="h-4 w-4" />,
    });
  }
  if (MODULES.devices) {
    kpiItems.push({
      label: "Authorized Device",
      value: device ? device.type || "Active" : "Not linked",
      delta: device ? device.status : "Action required",
      tone: device ? "present" : "late",
      icon: <Smartphone className="h-4 w-4" />,
    });
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Student Ledger"
        folio={`TERM ${new Date().getFullYear()} · ${studentLabel}`}
        title={`Welcome back, ${user?.name || "Student"}`}
        subtitle="Track live attendance windows, BLE check-ins, and course standing across the semester."
        headingLevel="h1"
        bordered
      />

      {kpiItems.length > 0 && <KpiStrip items={kpiItems} />}

      {(MODULES.attendance || MODULES.schedule) && heroSession && (
        <section className="ledger-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={heroStatus || "scheduled"} />
              <span className="font-mono-tabular text-xs text-primary font-medium">
                {heroSession.courseCode}
              </span>
            </div>
            <h2 className="font-display text-xl font-medium text-foreground">
              {heroSession.courseName || heroSession.courseCode}
            </h2>
            <p className="text-xs text-muted-foreground flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {formatLedgerDate(heroSession.startedAt)} ·{" "}
                {formatLedgerTime(heroSession.startedAt)}
              </span>
              <span>{formatDuration(heroSession.duration)}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            {MODULES.attendance && heroStatus === "live" ? (
              <Link
                href={`/attendance/${heroSession.id}`}
                className="btn-primary inline-flex items-center gap-2"
              >
                <Radio className="h-4 w-4" />
                <span>Check In Now</span>
              </Link>
            ) : MODULES.schedule ? (
              <Link
                href="/schedule"
                className="btn-secondary inline-flex items-center gap-2"
              >
                <span>View Schedule</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : null}
          </div>
        </section>
      )}

      {MODULES.courses && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-medium text-foreground">
              Enrolled Courses
            </h2>
            <Link
              href="/courses"
              className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              <span>Manage courses</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {enrolledCourses.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No courses enrolled"
              description="Enroll in your registered courses to see live attendance sessions and history."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {enrolledCourses.map((course) => {
                const courseSessions = sessionsByCourse.get(course.code) ?? [];
                const liveId = activeByCourse.get(course.code) ?? null;
                const cells: SessionStripCell[] = MODULES.attendance
                  ? courseSessions.slice(-12).map((s) => {
                      const rec = recordBySession.get(s.id);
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
                    })
                  : [];

                return (
                  <div
                    key={course.code}
                    className="ledger-surface p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-mono-tabular text-xs font-medium text-primary">
                          {course.code}
                        </span>
                        <h3 className="text-sm font-semibold text-foreground truncate">
                          {course.name}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {course.unit} units · {formatSemester(course.semester)}
                        </p>
                      </div>
                      <StatusBadge
                        status={
                          MODULES.attendance && liveId ? "live" : course.status
                        }
                        size="sm"
                      />
                    </div>

                    {cells.length > 0 && (
                      <SessionStrip cells={cells} maxCells={12} />
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-border">
                      <Link
                        href={`/courses/${encodeURIComponent(course.code)}`}
                        className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
                      >
                        <span>Course Ledger</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      {MODULES.attendance && liveId && (
                        <Link
                          href={`/attendance/${liveId}`}
                          className="text-xs font-medium text-status-verified hover:underline inline-flex items-center gap-1"
                        >
                          <Radio className="h-3.5 w-3.5" />
                          <span>Check In</span>
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {MODULES.attendance && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-medium text-foreground">
              Recent Check-Ins
            </h2>
            {MODULES.devices && (
              <Link
                href="/device"
                className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Device status</span>
              </Link>
            )}
          </div>

          {attendanceRows.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="No attendance records yet"
              description="Your verified check-ins will appear here as sessions take place."
            />
          ) : (
            <div className="ledger-surface divide-y divide-border overflow-hidden">
              {attendanceRows.slice(0, 6).map((row, idx) => (
                <LedgerRow
                  key={row.recordId ?? `${row.sessionId}-${idx}`}
                  accentTone={row.record === 1 ? "present" : "absent"}
                  code={row.courseCode || `S-${row.sessionId ?? idx}`}
                  title={row.courseName || "Lecture Session"}
                  subtitle={
                    row.recordedAt
                      ? `${formatLedgerDate(row.recordedAt)} · ${formatLedgerTime(row.recordedAt)}`
                      : "Recorded"
                  }
                  rightSlot={
                    <StatusBadge
                      status={row.record === 1 ? "present" : "absent"}
                      size="sm"
                    />
                  }
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
