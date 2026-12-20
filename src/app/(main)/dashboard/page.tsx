import Link from "next/link";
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
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/data/db";
import {
  attendanceRecords,
  authorizedDevices,
  courses,
  lectureSessions,
  studentEnrollments,
} from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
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
} from "../_lib/format";

export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const user = await getCurrentUser();
  const studentId = user?.studentId;
  const userId = user?.id;
  const studentLabel = user?.matricNo || user?.name || "Student";

  if (!user || !studentId || !userId) {
    return (
      <div className="space-y-6">
        <SectionHeader
          eyebrow="Student Ledger"
          folio="TERM 2026 · STUDENT"
          title="Welcome back"
          subtitle="Sign in with your student account to view attendance records, enrolled courses, and session check-ins."
          headingLevel="h1"
          bordered
        />
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No student record linked"
          description="Your account is missing an active student enrollment profile. Please sign out and sign back in or contact your department administrator."
        />
      </div>
    );
  }

  // Fetch enrolled courses
  const enrolledRows = await db
    .select({
      code: courses.code,
      name: courses.name,
      desc: courses.desc,
      unit: courses.unit,
      semester: courses.semester,
      status: courses.status,
      enrollmentStatus: studentEnrollments.enrollmentStatus,
    })
    .from(studentEnrollments)
    .innerJoin(courses, eq(studentEnrollments.courseCode, courses.code))
    .where(eq(studentEnrollments.studentId, studentId))
    .orderBy(courses.code);

  const enrolledCodes = enrolledRows.map((c) => c.code);

  const [deviceRow] = await db
    .select()
    .from(authorizedDevices)
    .where(eq(authorizedDevices.userId, userId))
    .orderBy(desc(authorizedDevices.updatedAt))
    .limit(1);

  const sessionRows =
    enrolledCodes.length > 0
      ? await db
          .select({
            id: lectureSessions.id,
            courseCode: lectureSessions.courseCode,
            startedAt: lectureSessions.startedAt,
            endedAt: lectureSessions.endedAt,
            duration: lectureSessions.duration,
            status: lectureSessions.status,
            courseName: courses.name,
          })
          .from(lectureSessions)
          .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
          .where(inArray(lectureSessions.courseCode, enrolledCodes))
          .orderBy(desc(lectureSessions.startedAt))
      : [];

  const attendanceRows = await db
    .select({
      id: attendanceRecords.id,
      sessionId: attendanceRecords.sessionId,
      record: attendanceRecords.record,
      recordedAt: attendanceRecords.recordedAt,
      courseCode: lectureSessions.courseCode,
      courseName: courses.name,
      startedAt: lectureSessions.startedAt,
      duration: lectureSessions.duration,
    })
    .from(attendanceRecords)
    .leftJoin(
      lectureSessions,
      eq(attendanceRecords.sessionId, lectureSessions.id)
    )
    .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
    .where(eq(attendanceRecords.studentId, studentId))
    .orderBy(desc(lectureSessions.startedAt), desc(attendanceRecords.recordedAt));

  // Index records by sessionId for SessionStrip construction
  const recordBySession = new Map<number, number>();
  for (const r of attendanceRows) {
    if (r.sessionId !== null) {
      recordBySession.set(r.sessionId, r.record);
    }
  }

  const nowMs = Date.now();
  const activeSessions = sessionRows.filter(
    (s) =>
      deriveSessionStatus(s.startedAt, s.endedAt, s.duration, s.status, nowMs) ===
      "live"
  );
  const upcomingSessions = sessionRows
    .filter(
      (s) =>
        deriveSessionStatus(
          s.startedAt,
          s.endedAt,
          s.duration,
          s.status,
          nowMs
        ) === "scheduled"
    )
    .sort(
      (a, b) =>
        (a.startedAt ? new Date(a.startedAt).getTime() : 0) -
        (b.startedAt ? new Date(b.startedAt).getTime() : 0)
    );

  const activeByCourse = new Map<string, number>();
  for (const s of activeSessions) {
    if (s.courseCode && !activeByCourse.has(s.courseCode)) {
      activeByCourse.set(s.courseCode, s.id);
    }
  }

  // Group sessions chronologically per course for SessionStrip
  const sessionsByCourse = new Map<string, typeof sessionRows>();
  for (const s of [...sessionRows].reverse()) {
    if (!s.courseCode) continue;
    const list = sessionsByCourse.get(s.courseCode) ?? [];
    list.push(s);
    sessionsByCourse.set(s.courseCode, list);
  }

  const totalMarked = attendanceRows.length;
  const verifiedCheckIns = attendanceRows.filter((r) => r.record === 1).length;
  const attendanceRate =
    totalMarked > 0 ? Math.round((verifiedCheckIns / totalMarked) * 100) : 0;

  const heroSession = activeSessions[0] ?? upcomingSessions[0] ?? sessionRows[0] ?? null;
  const heroStatus = heroSession
    ? deriveSessionStatus(
        heroSession.startedAt,
        heroSession.endedAt,
        heroSession.duration,
        heroSession.status,
        nowMs
      )
    : null;

  const rateTone: KpiStripItem["tone"] =
    totalMarked === 0
      ? "default"
      : attendanceRate >= 75
        ? "present"
        : attendanceRate >= 50
          ? "late"
          : "absent";

  const kpiItems: KpiStripItem[] = [
    {
      label: "Attendance Rate",
      value: `${attendanceRate}%`,
      tone: rateTone,
      delta: totalMarked > 0 ? `${verifiedCheckIns}/${totalMarked}` : undefined,
      context:
        totalMarked === 0
          ? "No records logged yet"
          : attendanceRate >= 75
            ? "Above 75% mandate"
            : "Below 75% threshold",
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
    {
      label: "Enrolled Courses",
      value: enrolledRows.length,
      tone: "primary",
      context: `${enrolledRows.reduce((sum, c) => sum + (c.unit ?? 0), 0)} credit units`,
      icon: <BookOpen className="h-4 w-4" />,
      href: "/courses",
    },
    {
      label: "Verified Check-Ins",
      value: verifiedCheckIns,
      tone: "verified",
      context: `${totalMarked - verifiedCheckIns} missed`,
      icon: <CheckCircle2 className="h-4 w-4" />,
      href: "/activities",
    },
    {
      label: "Active Sessions",
      value: activeSessions.length,
      tone: activeSessions.length > 0 ? "present" : "default",
      context:
        activeSessions.length > 0
          ? "Open for check-in"
          : `${sessionRows.length} logged sessions`,
      icon: <Radio className="h-4 w-4" />,
      href: "/schedule",
    },
  ];

  const recentAttendance = attendanceRows.slice(0, 6);

  return (
    <div className="space-y-5 md:space-y-7">
      {/* Editorial Greeting with double hairline rule & folio */}
      <SectionHeader
        eyebrow={studentLabel}
        folio="TERM 2026 · STUDENT LEDGER"
        title={`Welcome back${user.name ? `, ${user.name}` : ""}`}
        subtitle="Your live check-in window, enrolled course strips, and verified attendance record."
        headingLevel="h1"
        bordered
      />

      {/* HERO: Today & Check-In Readiness Panel */}
      <section
        aria-label="Today and check-in readiness"
        className={`rounded-[8px] border overflow-hidden ${
          heroStatus === "live"
            ? "border-status-present/40 bg-status-present-soft"
            : "border-border bg-surface ledger-ruled"
        }`}
      >
        <div className="p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">
                {heroStatus === "live"
                  ? "Open Check-In Window"
                  : heroStatus === "scheduled"
                    ? "Next Scheduled Class"
                    : heroSession
                      ? "Last Session"
                      : "Check-In Readiness"}
              </span>
              {heroStatus === "live" ? (
                <StatusBadge status="live" label="Live Now" size="sm" />
              ) : !deviceRow ? (
                <StatusBadge status="pending" label="Device Unpaired" size="sm" />
              ) : heroStatus === "scheduled" ? (
                <StatusBadge status="verified" label="BLE Device Ready" size="sm" />
              ) : null}
            </div>

            {heroSession ? (
              <div className="space-y-1">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <span className="font-mono-tabular text-xs font-medium px-2 py-0.5 rounded-[4px] border border-primary/25 bg-primary-soft text-primary shrink-0">
                    {heroSession.courseCode}
                  </span>
                  <h2 className="font-display text-2xl sm:text-[1.75rem] font-medium tracking-[-0.02em] text-foreground leading-tight">
                    {heroSession.courseName || heroSession.courseCode}
                  </h2>
                </div>
                <p className="font-mono-tabular text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {formatLedgerDate(heroSession.startedAt)} ·{" "}
                    {formatLedgerTime(heroSession.startedAt)} UTC
                  </span>
                  <span>Duration: {formatDuration(heroSession.duration)}</span>
                  <span>
                    Standing:{" "}
                    <strong className="text-foreground font-semibold">
                      {attendanceRate}%
                    </strong>{" "}
                    ({verifiedCheckIns}/{totalMarked})
                  </span>
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-foreground">
                  Ready for classroom verification
                </h2>
                <p className="text-sm text-muted-foreground">
                  Enroll in courses to see live lecture check-in windows and
                  track your attendance strip.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            {heroStatus === "live" && heroSession ? (
              <Link
                href={`/attendance/${heroSession.id}`}
                className="btn-primary inline-flex min-h-[48px] items-center justify-center gap-2 px-5 text-sm font-medium"
              >
                <Radio className="h-4 w-4" aria-hidden="true" />
                <span>Mark Attendance</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : !deviceRow ? (
              <Link
                href="/device"
                className="btn-primary inline-flex min-h-[48px] items-center justify-center gap-2 px-5 text-sm font-medium"
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                <span>Authorize Device</span>
              </Link>
            ) : (
              <Link
                href="/courses"
                className="btn-primary inline-flex min-h-[48px] items-center justify-center gap-2 px-5 text-sm font-medium"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Open Courses</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}

            <Link
              href={heroStatus === "live" ? "/device" : "/schedule"}
              className="btn-secondary inline-flex min-h-[48px] items-center justify-center gap-2 px-4 text-sm"
            >
              {heroStatus === "live" ? (
                <>
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                  <span>Device</span>
                </>
              ) : (
                <>
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  <span>Timetable</span>
                </>
              )}
            </Link>
          </div>
        </div>
      </section>

      {/* Compact Unified KPI Strip */}
      <KpiStrip items={kpiItems} columns={4} />

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Enrolled Courses with Segmented SessionStrip + Recent Ledger */}
        <div className="lg:col-span-2 space-y-6 min-w-0">
          <section className="ledger-surface overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-border bg-surface-muted/40">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-medium text-foreground">
                  Enrolled Courses
                </h2>
                <p className="text-xs text-muted-foreground">
                  Per-session attendance strips across your term load
                </p>
              </div>
              <Link
                href="/courses"
                className="inline-flex min-h-[44px] items-center gap-1 text-xs font-medium text-primary hover:underline underline-offset-4 shrink-0"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {enrolledRows.length > 0 ? (
              <ul className="divide-y divide-border">
                {enrolledRows.map((course) => {
                  const courseSessions = sessionsByCourse.get(course.code) ?? [];
                  const cells: SessionStripCell[] = courseSessions.map((s) => {
                    const rec = recordBySession.get(s.id);
                    const sStatus = deriveSessionStatus(
                      s.startedAt,
                      s.endedAt,
                      s.duration,
                      s.status,
                      nowMs
                    );
                    const cellStatus =
                      rec === 1
                        ? "present"
                        : rec === 0
                          ? "absent"
                          : sStatus === "scheduled" || sStatus === "live"
                            ? "upcoming"
                            : "absent";
                    return {
                      id: s.id,
                      status: cellStatus,
                      label: formatLedgerDate(s.startedAt),
                    };
                  });

                  const markedCount = courseSessions.filter((s) =>
                    recordBySession.has(s.id)
                  ).length;
                  const presentCount = courseSessions.filter(
                    (s) => recordBySession.get(s.id) === 1
                  ).length;
                  const pct =
                    markedCount > 0
                      ? Math.round((presentCount / markedCount) * 100)
                      : 0;
                  const liveSessionId = activeByCourse.get(course.code);

                  return (
                    <li
                      key={course.code}
                      className="px-4 sm:px-5 py-3.5 hover:bg-surface-muted/40 ledger-motion"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] items-center gap-3 md:gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono-tabular text-[11px] font-medium px-1.5 py-0.5 rounded-[4px] border border-primary/20 bg-primary-soft text-primary">
                              {course.code}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {formatSemester(course.semester)} · {course.unit}{" "}
                              {course.unit === 1 ? "Unit" : "Units"}
                            </span>
                            {liveSessionId && (
                              <StatusBadge status="live" size="sm" />
                            )}
                          </div>
                          <Link
                            href={`/courses/${course.code}`}
                            className="flex min-h-[44px] items-center font-display text-base font-medium text-foreground hover:text-primary ledger-motion"
                          >
                            <span className="line-clamp-2 leading-snug">
                              {course.name}
                            </span>
                          </Link>
                        </div>

                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex-1 min-w-0 space-y-1">
                            <SessionStrip cells={cells} maxCells={15} />
                            <p className="text-[11px] text-muted-foreground font-sans tabular-nums">
                              {presentCount}/{markedCount} verified
                            </p>
                          </div>
                          <span className="font-sans text-base font-medium tabular-nums text-foreground shrink-0 w-11 text-right leading-none">
                            {markedCount > 0 ? `${pct}%` : "—"}
                          </span>
                        </div>

                        <div className="hidden md:flex items-center justify-end">
                          <Link
                            href={
                              liveSessionId
                                ? `/attendance/${liveSessionId}`
                                : `/courses/${course.code}`
                            }
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] border border-border bg-surface text-foreground hover:bg-surface-muted hover:border-border-strong ledger-motion"
                            aria-label={
                              liveSessionId
                                ? `Check in to ${course.code}`
                                : `Open ${course.code}`
                            }
                          >
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="p-5">
                <EmptyState
                  compact
                  icon={<BookOpen className="h-4 w-4" />}
                  title="No courses enrolled yet"
                  description="Enroll in your term modules to begin logging lecture attendance."
                  action={
                    <Link
                      href="/courses"
                      className="btn-primary inline-flex min-h-[44px] items-center gap-2"
                    >
                      <span>Browse Courses</span>
                    </Link>
                  }
                />
              </div>
            )}
          </section>

          {/* Compact Recent Attendance Ledger using LedgerRow */}
          <section className="ledger-surface overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-border bg-surface-muted/40">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-medium text-foreground">
                  Recent Attendance
                </h2>
                <p className="text-xs text-muted-foreground">
                  Latest recorded check-ins and absences
                </p>
              </div>
              <Link
                href="/activities"
                className="inline-flex min-h-[44px] items-center gap-1 text-xs font-medium text-primary hover:underline underline-offset-4 shrink-0"
              >
                <span>Full log</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentAttendance.length > 0 ? (
              <div className="divide-y divide-border">
                {recentAttendance.map((entry) => {
                  const isPresent = entry.record === 1;
                  const stamp = entry.startedAt ?? entry.recordedAt;
                  return (
                    <LedgerRow
                      key={entry.id}
                      code={entry.courseCode ?? "MODULE"}
                      title={entry.courseName || "Lecture Session"}
                      meta={`${formatLedgerDate(stamp)} · ${formatLedgerTime(stamp)}`}
                      status={isPresent ? "present" : "absent"}
                      href={
                        entry.courseCode
                          ? `/courses/${entry.courseCode}`
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            ) : (
              <div className="p-5">
                <EmptyState
                  compact
                  icon={<ClipboardCheck className="h-4 w-4" />}
                  title="No attendance records yet"
                  description="Check-ins from classroom sessions will appear here automatically."
                />
              </div>
            )}
          </section>
        </div>

        {/* Right Rail: Authorized Device & Quick Links */}
        <div className="space-y-6 min-w-0">
          <section className="ledger-surface p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-medium text-foreground">
                Registered Device
              </h2>
              <StatusBadge
                status={deviceRow ? deviceRow.status : "pending"}
                label={deviceRow ? undefined : "Unpaired"}
                size="sm"
              />
            </div>

            {deviceRow ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-[6px] border border-primary/20 bg-primary-soft text-primary flex items-center justify-center shrink-0">
                    <Smartphone className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {deviceRow.type || "Authorized Device"}
                    </p>
                    <p className="font-mono-tabular text-xs text-muted-foreground mt-0.5">
                      Updated{" "}
                      {formatLedgerDate(
                        deviceRow.updatedAt ?? deviceRow.authorizedAt
                      )}
                    </p>
                  </div>
                </div>

                <div className="rounded-[6px] border border-border bg-surface-muted p-3">
                  <p className="font-sans text-[10px] font-medium uppercase tracking-[0.04em] text-muted-foreground mb-1">
                    Device UUID
                  </p>
                  <p className="font-mono-tabular text-xs text-foreground break-all">
                    {deviceRow.uuid}
                  </p>
                </div>

                <div className="flex items-start gap-2 text-xs text-muted-foreground">
                  <ShieldCheck
                    className="h-4 w-4 text-status-verified shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Ready for BLE proximity check-ins during active lectures.
                  </span>
                </div>
              </div>
            ) : (
              <EmptyState
                compact
                icon={<Smartphone className="h-4 w-4" />}
                title="No device paired"
                description="Authorize your device before attending live sessions."
              />
            )}

            <Link
              href="/device"
              className={`w-full inline-flex min-h-[44px] items-center justify-center gap-2 ${
                deviceRow ? "btn-secondary" : "btn-primary"
              }`}
            >
              <span>{deviceRow ? "Manage Device" : "Authorize Device"}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>

          <section className="ledger-surface p-5 space-y-3">
            <h2 className="font-display text-lg font-medium text-foreground">
              Session Strip Key
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Each rectangular block represents one chronological lecture
              session in a module.
            </p>
            <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-[2px] bg-status-present border border-status-present/40 shrink-0" />
                <span className="text-muted-foreground">Present</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-[2px] bg-status-absent border border-status-absent/40 shrink-0" />
                <span className="text-muted-foreground">Absent</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-[2px] bg-surface-muted border border-border-strong shrink-0" />
                <span className="text-muted-foreground">Upcoming</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
