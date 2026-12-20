import Link from "next/link";
import { getServerSession } from "next-auth/next";
import {
  Users,
  Briefcase,
  BookOpen,
  Smartphone,
  ClipboardCheck,
  CalendarClock,
  Activity as ActivityIcon,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  PlayCircle,
  UserX,
} from "lucide-react";
import {
  and,
  avg,
  count,
  countDistinct,
  desc,
  eq,
  gte,
  inArray,
} from "drizzle-orm";
import { authOptions } from "@/app/api/auth/[...nextauth]/authOptions";
import { UserRole } from "@/types/auth";
import { db } from "@/data/db";
import {
  activities,
  attendanceRecords,
  authorizedDevices,
  courseAssignments,
  courses,
  lectureSessions,
  studentEnrollments,
  students,
  users,
} from "@/data/db/schema";
import {
  AvatarMonogram,
  ComplianceBar,
  EmptyState,
  KpiStrip,
  LedgerRow,
  SectionHeader,
  StatusBadge,
} from "@/components/CivicPrimitives";
import DashboardAttendanceTrendLoader, {
  TrendRange,
} from "./DashboardAttendanceTrendLoader";
import type { AttendanceTrendPoint } from "@/components/admin/DashboardAttendanceTrend";
import StaffCourseClaimPanel, {
  type ClaimableCourseItem,
} from "./StaffCourseClaimPanel";

export const dynamic = "force-dynamic";

type TrendDataByRange = Record<TrendRange, AttendanceTrendPoint[]>;

function deriveSessionStatus(
  status: string | null,
  startedAt: Date | null,
  endedAt: Date | null,
  durationMinutes?: number | null
): string {
  const normalized = (status ?? "").trim();
  if (normalized) return normalized;

  const now = Date.now();
  const startMs = startedAt ? startedAt.getTime() : null;
  const endMs = endedAt ? endedAt.getTime() : null;
  const effectiveEndMs =
    endMs ??
    (startMs !== null ? startMs + (durationMinutes || 60) * 60_000 : null);

  if (effectiveEndMs !== null && effectiveEndMs < now) return "completed";
  if (
    startMs !== null &&
    startMs <= now &&
    (effectiveEndMs === null || effectiveEndMs >= now)
  ) {
    return "live";
  }
  if (startMs !== null && startMs > now) return "scheduled";
  return "completed";
}

function formatDateTime(value: Date | null): string {
  if (!value) return "—";
  return value.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPercent(raw: string | number | null | undefined): {
  display: string;
  numeric: number | null;
} {
  if (raw === null || raw === undefined) return { display: "—", numeric: null };
  const val = typeof raw === "number" ? raw : parseFloat(raw);
  if (Number.isNaN(val)) return { display: "—", numeric: null };
  const pct = val * 100;
  return { display: `${pct.toFixed(1)}%`, numeric: pct };
}

function buildTrendBuckets(
  rows: { startedAt: Date | null; avgRate: string | number | null }[],
  days: number
): AttendanceTrendPoint[] {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const dayMap = new Map<string, number[]>();

  for (const row of rows) {
    if (!row.startedAt) continue;
    if (row.startedAt.getTime() < cutoff) continue;
    const rate =
      typeof row.avgRate === "number"
        ? row.avgRate
        : parseFloat(String(row.avgRate ?? "NaN"));
    if (Number.isNaN(rate)) continue;

    const key = row.startedAt.toISOString().slice(0, 10);
    const list = dayMap.get(key) ?? [];
    list.push(rate);
    dayMap.set(key, list);
  }

  return Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, rates]) => ({
      date,
      rate: Math.round(
        (rates.reduce((acc, v) => acc + v, 0) / rates.length) * 100
      ),
    }));
}

async function getTrendDataByRange(
  courseCodes?: string[]
): Promise<TrendDataByRange> {
  if (courseCodes && courseCodes.length === 0) {
    return { weekly: [], monthly: [], semester: [] };
  }

  const startDate = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);
  const conditions = [gte(lectureSessions.startedAt, startDate)];
  if (courseCodes && courseCodes.length > 0) {
    conditions.push(inArray(lectureSessions.courseCode, courseCodes));
  }

  const sessionRates = await db
    .select({
      sessionId: lectureSessions.id,
      startedAt: lectureSessions.startedAt,
      avgRate: avg(attendanceRecords.record),
    })
    .from(lectureSessions)
    .innerJoin(
      attendanceRecords,
      eq(attendanceRecords.sessionId, lectureSessions.id)
    )
    .where(and(...conditions))
    .groupBy(lectureSessions.id, lectureSessions.startedAt);

  return {
    weekly: buildTrendBuckets(sessionRates, 7),
    monthly: buildTrendBuckets(sessionRates, 30),
    semester: buildTrendBuckets(sessionRates, 120),
  };
}

interface CourseOversightRow {
  code: string;
  name: string;
  status: string;
  semester: number;
  unit: number;
  lecturerName: string | null;
  enrolledCount: number;
  sessionsCount: number;
  attendanceRate: number | null;
}

interface FacultyDirectoryRow {
  id: number;
  username: string;
  assignedCourses: string[];
  deviceCount: number;
  createdAt: Date | null;
}

interface SessionSummaryRow {
  id: number;
  courseCode: string | null;
  courseName: string | null;
  startedAt: Date | null;
  endedAt: Date | null;
  duration: number;
  status: string | null;
  attendanceRate: number | null;
  recordsCount: number;
}

interface ComplianceBands {
  compliant: number;
  watch: number;
  critical: number;
  total: number;
}

function computeComplianceBands(rates: number[]): ComplianceBands {
  let compliant = 0;
  let watch = 0;
  let critical = 0;
  for (const r of rates) {
    if (r >= 75) compliant++;
    else if (r >= 50) watch++;
    else critical++;
  }
  return { compliant, watch, critical, total: rates.length };
}

async function getCampusAdminData() {
  const [
    [studentTotal],
    facultyUsers,
    [courseTotal],
    deviceStatuses,
    [overallAttendance],
    allCourses,
    assignments,
    deviceCountsByUser,
    enrollCounts,
    sessionCounts,
    courseAttendance,
    studentAttendanceRows,
    recentSessionsRaw,
    recentActivities,
    trendData,
  ] = await Promise.all([
    db.select({ value: count(students.id) }).from(students),
    db
      .select({
        id: users.id,
        username: users.username,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.roleId, UserRole.LECTURER))
      .orderBy(users.username),
    db.select({ value: count(courses.code) }).from(courses),
    db
      .select({
        status: authorizedDevices.status,
        value: count(authorizedDevices.id),
      })
      .from(authorizedDevices)
      .groupBy(authorizedDevices.status),
    db.select({ value: avg(attendanceRecords.record) }).from(attendanceRecords),
    db
      .select({
        code: courses.code,
        name: courses.name,
        status: courses.status,
        semester: courses.semester,
        unit: courses.unit,
      })
      .from(courses)
      .orderBy(courses.code),
    db
      .select({
        assigneeId: courseAssignments.assigneeId,
        courseCode: courseAssignments.courseCode,
        lecturerName: users.username,
      })
      .from(courseAssignments)
      .leftJoin(users, eq(courseAssignments.assigneeId, users.id)),
    db
      .select({
        userId: authorizedDevices.userId,
        value: count(authorizedDevices.id),
      })
      .from(authorizedDevices)
      .groupBy(authorizedDevices.userId),
    db
      .select({
        courseCode: studentEnrollments.courseCode,
        value: countDistinct(studentEnrollments.studentId),
      })
      .from(studentEnrollments)
      .groupBy(studentEnrollments.courseCode),
    db
      .select({
        courseCode: lectureSessions.courseCode,
        value: count(lectureSessions.id),
      })
      .from(lectureSessions)
      .groupBy(lectureSessions.courseCode),
    db
      .select({
        courseCode: lectureSessions.courseCode,
        value: avg(attendanceRecords.record),
      })
      .from(lectureSessions)
      .innerJoin(
        attendanceRecords,
        eq(attendanceRecords.sessionId, lectureSessions.id)
      )
      .groupBy(lectureSessions.courseCode),
    db
      .select({
        studentId: attendanceRecords.studentId,
        value: avg(attendanceRecords.record),
      })
      .from(attendanceRecords)
      .groupBy(attendanceRecords.studentId),
    db
      .select({
        id: lectureSessions.id,
        courseCode: lectureSessions.courseCode,
        courseName: courses.name,
        startedAt: lectureSessions.startedAt,
        endedAt: lectureSessions.endedAt,
        duration: lectureSessions.duration,
        status: lectureSessions.status,
        avgRate: avg(attendanceRecords.record),
        recordsCount: count(attendanceRecords.id),
      })
      .from(lectureSessions)
      .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
      .leftJoin(
        attendanceRecords,
        eq(attendanceRecords.sessionId, lectureSessions.id)
      )
      .groupBy(
        lectureSessions.id,
        lectureSessions.courseCode,
        courses.name,
        lectureSessions.startedAt,
        lectureSessions.endedAt,
        lectureSessions.duration,
        lectureSessions.status
      )
      .orderBy(desc(lectureSessions.startedAt))
      .limit(6),
    db
      .select()
      .from(activities)
      .orderBy(desc(activities.timestamp), desc(activities.createdAt))
      .limit(6),
    getTrendDataByRange(),
  ]);

  const lecturerByCourse = new Map<string, string>();
  const coursesByLecturer = new Map<number, string[]>();
  for (const row of assignments) {
    if (row.courseCode && row.lecturerName) {
      lecturerByCourse.set(row.courseCode, row.lecturerName);
    }
    if (row.assigneeId !== null && row.courseCode) {
      const list = coursesByLecturer.get(row.assigneeId) ?? [];
      list.push(row.courseCode);
      coursesByLecturer.set(row.assigneeId, list);
    }
  }

  const devicesByUser = new Map<number, number>();
  for (const row of deviceCountsByUser) {
    if (row.userId !== null) devicesByUser.set(row.userId, row.value);
  }

  const enrollByCourse = new Map<string, number>();
  for (const row of enrollCounts) {
    if (row.courseCode) enrollByCourse.set(row.courseCode, row.value);
  }

  const sessionsByCourse = new Map<string, number>();
  for (const row of sessionCounts) {
    if (row.courseCode) sessionsByCourse.set(row.courseCode, row.value);
  }

  const rateByCourse = new Map<string, number | null>();
  for (const row of courseAttendance) {
    if (row.courseCode) {
      rateByCourse.set(row.courseCode, formatPercent(row.value).numeric);
    }
  }

  const courseRows: CourseOversightRow[] = allCourses.map((c) => ({
    ...c,
    lecturerName: lecturerByCourse.get(c.code) ?? null,
    enrolledCount: enrollByCourse.get(c.code) ?? 0,
    sessionsCount: sessionsByCourse.get(c.code) ?? 0,
    attendanceRate: rateByCourse.get(c.code) ?? null,
  }));

  const facultyRows: FacultyDirectoryRow[] = facultyUsers.map((u) => ({
    id: u.id,
    username: u.username,
    assignedCourses: (coursesByLecturer.get(u.id) ?? []).sort(),
    deviceCount: devicesByUser.get(u.id) ?? 0,
    createdAt: u.createdAt,
  }));

  const recentSessions: SessionSummaryRow[] = recentSessionsRaw.map((s) => ({
    id: s.id,
    courseCode: s.courseCode,
    courseName: s.courseName,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    duration: s.duration,
    status: s.status,
    attendanceRate: formatPercent(s.avgRate).numeric,
    recordsCount: s.recordsCount,
  }));

  let totalDevices = 0;
  let authorizedDeviceCount = 0;
  let revokedDeviceCount = 0;
  for (const row of deviceStatuses) {
    const n = row.value ?? 0;
    totalDevices += n;
    const norm = (row.status ?? "").trim().toLowerCase();
    if (norm === "revoked" || norm === "blocked" || norm === "inactive") {
      revokedDeviceCount += n;
    } else {
      authorizedDeviceCount += n;
    }
  }

  const unassignedCoursesCount = courseRows.filter(
    (c) => !c.lecturerName
  ).length;
  const mandateBreachCoursesCount = courseRows.filter(
    (c) => c.attendanceRate !== null && c.attendanceRate < 75
  ).length;

  const studentRates = studentAttendanceRows
    .map((r) => formatPercent(r.value).numeric)
    .filter((n): n is number => n !== null);
  const studentBands = computeComplianceBands(studentRates);

  const courseRates = courseRows
    .map((c) => c.attendanceRate)
    .filter((n): n is number => n !== null);
  const courseBands = computeComplianceBands(courseRates);

  const lowestCourses = [...courseRows]
    .filter((c) => c.attendanceRate !== null)
    .sort((a, b) => (a.attendanceRate ?? 100) - (b.attendanceRate ?? 100))
    .slice(0, 3);

  const attendance = formatPercent(overallAttendance?.value);

  return {
    totalStudents: studentTotal?.value ?? 0,
    activeFaculty: facultyUsers.length,
    totalCourses: courseTotal?.value ?? 0,
    authorizedDevices: totalDevices,
    authorizedDeviceCount,
    revokedDeviceCount,
    unassignedCoursesCount,
    mandateBreachCoursesCount,
    studentBands,
    courseBands,
    lowestCourses,
    attendance,
    courseRows,
    facultyRows,
    recentSessions,
    recentActivities,
    trendData,
  };
}

async function getClaimableCourses(): Promise<ClaimableCourseItem[]> {
  const [allCourses, enrollCounts, sessionCounts, courseAttendance] =
    await Promise.all([
      db
        .select({
          code: courses.code,
          name: courses.name,
          status: courses.status,
          semester: courses.semester,
          unit: courses.unit,
        })
        .from(courses)
        .orderBy(courses.code),
      db
        .select({
          courseCode: studentEnrollments.courseCode,
          value: countDistinct(studentEnrollments.studentId),
        })
        .from(studentEnrollments)
        .groupBy(studentEnrollments.courseCode),
      db
        .select({
          courseCode: lectureSessions.courseCode,
          value: count(lectureSessions.id),
        })
        .from(lectureSessions)
        .groupBy(lectureSessions.courseCode),
      db
        .select({
          courseCode: lectureSessions.courseCode,
          value: avg(attendanceRecords.record),
        })
        .from(lectureSessions)
        .innerJoin(
          attendanceRecords,
          eq(attendanceRecords.sessionId, lectureSessions.id)
        )
        .groupBy(lectureSessions.courseCode),
    ]);

  const enrollMap = new Map<string, number>();
  for (const r of enrollCounts) {
    if (r.courseCode) enrollMap.set(r.courseCode, r.value);
  }
  const sessionMap = new Map<string, number>();
  for (const r of sessionCounts) {
    if (r.courseCode) sessionMap.set(r.courseCode, r.value);
  }
  const rateMap = new Map<string, number | null>();
  for (const r of courseAttendance) {
    if (r.courseCode) rateMap.set(r.courseCode, formatPercent(r.value).numeric);
  }

  return allCourses.map((c) => ({
    ...c,
    enrolledCount: enrollMap.get(c.code) ?? 0,
    sessionsCount: sessionMap.get(c.code) ?? 0,
    attendanceRate: rateMap.get(c.code) ?? null,
  }));
}

async function getStaffDashboardData(assigneeId: number) {
  const [assignedRows, [myDeviceRow]] = await Promise.all([
    db
      .select({
        code: courses.code,
        name: courses.name,
        status: courses.status,
        semester: courses.semester,
        unit: courses.unit,
      })
      .from(courseAssignments)
      .innerJoin(courses, eq(courseAssignments.courseCode, courses.code))
      .where(eq(courseAssignments.assigneeId, assigneeId))
      .orderBy(courses.code),
    db
      .select({ value: count(authorizedDevices.id) })
      .from(authorizedDevices)
      .where(eq(authorizedDevices.userId, assigneeId)),
  ]);

  const courseCodes = assignedRows.map((c) => c.code);

  if (courseCodes.length === 0) {
    const claimableCourses = await getClaimableCourses();
    return {
      assignedCoursesCount: 0,
      enrolledStudentsCount: 0,
      sessionsHeldCount: 0,
      myDevicesCount: myDeviceRow?.value ?? 0,
      atRiskStudentsCount: 0,
      attendance: { display: "—", numeric: null },
      courseRows: [] as CourseOversightRow[],
      recentSessions: [] as SessionSummaryRow[],
      trendData: { weekly: [], monthly: [], semester: [] } as TrendDataByRange,
      claimableCourses,
    };
  }

  const [
    [totalEnrolled],
    [totalSessions],
    [overallAttendance],
    enrollCounts,
    sessionCounts,
    courseAttendance,
    scopedStudentRates,
    recentSessionsRaw,
    trendData,
  ] = await Promise.all([
    db
      .select({ value: countDistinct(studentEnrollments.studentId) })
      .from(studentEnrollments)
      .where(inArray(studentEnrollments.courseCode, courseCodes)),
    db
      .select({ value: count(lectureSessions.id) })
      .from(lectureSessions)
      .where(inArray(lectureSessions.courseCode, courseCodes)),
    db
      .select({ value: avg(attendanceRecords.record) })
      .from(attendanceRecords)
      .innerJoin(
        lectureSessions,
        eq(attendanceRecords.sessionId, lectureSessions.id)
      )
      .where(inArray(lectureSessions.courseCode, courseCodes)),
    db
      .select({
        courseCode: studentEnrollments.courseCode,
        value: countDistinct(studentEnrollments.studentId),
      })
      .from(studentEnrollments)
      .where(inArray(studentEnrollments.courseCode, courseCodes))
      .groupBy(studentEnrollments.courseCode),
    db
      .select({
        courseCode: lectureSessions.courseCode,
        value: count(lectureSessions.id),
      })
      .from(lectureSessions)
      .where(inArray(lectureSessions.courseCode, courseCodes))
      .groupBy(lectureSessions.courseCode),
    db
      .select({
        courseCode: lectureSessions.courseCode,
        value: avg(attendanceRecords.record),
      })
      .from(lectureSessions)
      .innerJoin(
        attendanceRecords,
        eq(attendanceRecords.sessionId, lectureSessions.id)
      )
      .where(inArray(lectureSessions.courseCode, courseCodes))
      .groupBy(lectureSessions.courseCode),
    db
      .select({
        studentId: attendanceRecords.studentId,
        value: avg(attendanceRecords.record),
      })
      .from(attendanceRecords)
      .innerJoin(
        lectureSessions,
        eq(attendanceRecords.sessionId, lectureSessions.id)
      )
      .where(inArray(lectureSessions.courseCode, courseCodes))
      .groupBy(attendanceRecords.studentId),
    db
      .select({
        id: lectureSessions.id,
        courseCode: lectureSessions.courseCode,
        courseName: courses.name,
        startedAt: lectureSessions.startedAt,
        endedAt: lectureSessions.endedAt,
        duration: lectureSessions.duration,
        status: lectureSessions.status,
        avgRate: avg(attendanceRecords.record),
        recordsCount: count(attendanceRecords.id),
      })
      .from(lectureSessions)
      .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
      .leftJoin(
        attendanceRecords,
        eq(attendanceRecords.sessionId, lectureSessions.id)
      )
      .where(inArray(lectureSessions.courseCode, courseCodes))
      .groupBy(
        lectureSessions.id,
        lectureSessions.courseCode,
        courses.name,
        lectureSessions.startedAt,
        lectureSessions.endedAt,
        lectureSessions.duration,
        lectureSessions.status
      )
      .orderBy(desc(lectureSessions.startedAt))
      .limit(6),
    getTrendDataByRange(courseCodes),
  ]);

  const enrollByCourse = new Map<string, number>();
  for (const row of enrollCounts) {
    if (row.courseCode) enrollByCourse.set(row.courseCode, row.value);
  }

  const sessionsByCourse = new Map<string, number>();
  for (const row of sessionCounts) {
    if (row.courseCode) sessionsByCourse.set(row.courseCode, row.value);
  }

  const rateByCourse = new Map<string, number | null>();
  for (const row of courseAttendance) {
    if (row.courseCode) {
      rateByCourse.set(row.courseCode, formatPercent(row.value).numeric);
    }
  }

  const atRiskStudentsCount = scopedStudentRates.filter((r) => {
    const pct = formatPercent(r.value).numeric;
    return pct !== null && pct < 75;
  }).length;

  const courseRows: CourseOversightRow[] = assignedRows.map((c) => ({
    ...c,
    lecturerName: null,
    enrolledCount: enrollByCourse.get(c.code) ?? 0,
    sessionsCount: sessionsByCourse.get(c.code) ?? 0,
    attendanceRate: rateByCourse.get(c.code) ?? null,
  }));

  const recentSessions: SessionSummaryRow[] = recentSessionsRaw.map((s) => ({
    id: s.id,
    courseCode: s.courseCode,
    courseName: s.courseName,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    duration: s.duration,
    status: s.status,
    attendanceRate: formatPercent(s.avgRate).numeric,
    recordsCount: s.recordsCount,
  }));

  return {
    assignedCoursesCount: assignedRows.length,
    enrolledStudentsCount: totalEnrolled?.value ?? 0,
    sessionsHeldCount: totalSessions?.value ?? 0,
    myDevicesCount: myDeviceRow?.value ?? 0,
    atRiskStudentsCount,
    attendance: formatPercent(overallAttendance?.value),
    courseRows,
    recentSessions,
    trendData,
    claimableCourses: [] as ClaimableCourseItem[],
  };
}

function getActivityCategoryIcon(category: string) {
  switch (category) {
    case "Device Management":
      return (
        <Smartphone
          className="h-4 w-4 text-status-verified"
          aria-hidden="true"
        />
      );
    case "Course Management":
      return <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />;
    case "User Management":
      return (
        <Users className="h-4 w-4 text-status-present" aria-hidden="true" />
      );
    default:
      return (
        <CheckCircle2
          className="h-4 w-4 text-muted-foreground"
          aria-hidden="true"
        />
      );
  }
}

export default async function AdminOverviewPage() {
  const session = await getServerSession(authOptions);
  const roleId = session?.user?.roleId ?? UserRole.LECTURER;
  const isAdmin = roleId === UserRole.ADMIN;

  if (isAdmin) {
    const data = await getCampusAdminData();
    const rateTone =
      data.attendance.numeric === null
        ? "default"
        : data.attendance.numeric >= 75
          ? "present"
          : "late";
    const rateDelta =
      data.attendance.numeric === null
        ? undefined
        : data.attendance.numeric >= 75
          ? "≥ 75% mandate"
          : "Below 75%";

    const studentTotalBand = Math.max(1, data.studentBands.total);
    const compliantPct = Math.round(
      (data.studentBands.compliant / studentTotalBand) * 100
    );
    const watchPct = Math.round(
      (data.studentBands.watch / studentTotalBand) * 100
    );
    const criticalPct = Math.round(
      (data.studentBands.critical / studentTotalBand) * 100
    );

    return (
      <div className="space-y-6 sm:space-y-8">
        <SectionHeader
          headingLevel="h1"
          bordered
          eyebrow="Campus Admin · Academic Registry"
          folio="TERM 2026 · GOVERNANCE"
          title="Campus Operations Overview"
          subtitle="Institution-wide attendance compliance, faculty assignments, lecture sessions, and authorized hardware registry."
          actions={
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
              <Link
                href="/admin/devices"
                className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2 text-sm"
              >
                <Smartphone
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <span>Devices</span>
              </Link>
              <Link
                href="/admin/attendance-reports"
                className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2 text-sm"
              >
                <BarChart3
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <span>Reports</span>
              </Link>
              <Link
                href="/admin/courses"
                className="btn-primary col-span-2 sm:col-span-1 inline-flex min-h-[44px] items-center justify-center gap-2 text-sm"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>All Courses</span>
              </Link>
            </div>
          }
        />

        <KpiStrip
          columns={5}
          items={[
            {
              label: "Total Students",
              value: data.totalStudents.toLocaleString(),
              context: "Registered student records",
              icon: <Users />,
              href: "/admin/attendance-reports",
            },
            {
              label: "Active Faculty",
              value: data.activeFaculty.toLocaleString(),
              context: "View faculty directory",
              icon: <Briefcase />,
              href: "#faculty-directory",
            },
            {
              label: "Campus Courses",
              value: data.totalCourses.toLocaleString(),
              context: "Registry catalog",
              icon: <BookOpen />,
              href: "/admin/courses",
            },
            {
              label: "Authorized Devices",
              value: data.authorizedDevices.toLocaleString(),
              context: "Across all campus users",
              tone: "verified",
              icon: <Smartphone />,
              href: "/admin/devices",
            },
            {
              label: "Campus Attendance",
              value: data.attendance.display,
              delta: rateDelta,
              context: "Cumulative session average",
              tone: rateTone,
              icon: <ClipboardCheck />,
              href: "/admin/attendance-reports",
            },
          ]}
        />

        {/* Governance Exception & Triage Strip */}
        <section
          aria-label="Governance exceptions and triage"
          className="rounded-[8px] border border-border bg-surface overflow-hidden"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border">
            <Link
              href="/admin/courses"
              className="group flex items-start justify-between gap-3 p-4 hover:bg-surface-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ledger-motion"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <AlertTriangle
                    className={
                      data.unassignedCoursesCount > 0
                        ? "h-4 w-4 text-status-late shrink-0"
                        : "h-4 w-4 text-status-present shrink-0"
                    }
                    aria-hidden="true"
                  />
                  <span className="font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground">
                    Unassigned Modules
                  </span>
                </div>
                <p className="text-sm font-medium text-foreground">
                  {data.unassignedCoursesCount > 0
                    ? `${data.unassignedCoursesCount} of ${data.totalCourses} courses lack assigned faculty`
                    : "All catalog modules have assigned faculty"}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <StatusBadge
                  status={data.unassignedCoursesCount > 0 ? "late" : "present"}
                  label={
                    data.unassignedCoursesCount > 0
                      ? `${data.unassignedCoursesCount} open`
                      : "Staffed"
                  }
                  size="sm"
                />
                <ArrowUpRight
                  className="h-4 w-4 text-muted-foreground group-hover:text-primary"
                  aria-hidden="true"
                />
              </div>
            </Link>

            <Link
              href="/admin/attendance-reports"
              className="group flex items-start justify-between gap-3 p-4 hover:bg-surface-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ledger-motion"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <ClipboardCheck
                    className={
                      data.mandateBreachCoursesCount > 0
                        ? "h-4 w-4 text-status-absent shrink-0"
                        : "h-4 w-4 text-status-present shrink-0"
                    }
                    aria-hidden="true"
                  />
                  <span className="font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground">
                    Mandate Breaches (&lt;75%)
                  </span>
                </div>
                <p className="text-sm font-medium text-foreground">
                  {data.mandateBreachCoursesCount > 0
                    ? `${data.mandateBreachCoursesCount} modules below 75% attendance target`
                    : "All measured modules meet the 75% mandate"}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <StatusBadge
                  status={
                    data.mandateBreachCoursesCount > 0 ? "absent" : "present"
                  }
                  label={
                    data.mandateBreachCoursesCount > 0
                      ? `${data.mandateBreachCoursesCount} alert`
                      : "Compliant"
                  }
                  size="sm"
                />
                <ArrowUpRight
                  className="h-4 w-4 text-muted-foreground group-hover:text-primary"
                  aria-hidden="true"
                />
              </div>
            </Link>

            <Link
              href="/admin/devices"
              className="group flex items-start justify-between gap-3 p-4 hover:bg-surface-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ledger-motion"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    className="h-4 w-4 text-status-verified shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground">
                    Hardware Registry
                  </span>
                </div>
                <p className="text-sm font-medium text-foreground">
                  {data.authorizedDeviceCount} authorized ·{" "}
                  {data.revokedDeviceCount} revoked or inactive
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <StatusBadge
                  status={data.revokedDeviceCount > 0 ? "late" : "verified"}
                  label={
                    data.revokedDeviceCount > 0
                      ? `${data.revokedDeviceCount} review`
                      : "Verified"
                  }
                  size="sm"
                />
                <ArrowUpRight
                  className="h-4 w-4 text-muted-foreground group-hover:text-primary"
                  aria-hidden="true"
                />
              </div>
            </Link>
          </div>
        </section>

        {/* 8 + 4 Analytical Grid Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-8 rounded-[8px] border border-border bg-surface p-4 sm:p-6 flex flex-col">
            <DashboardAttendanceTrendLoader
              initialDataByRange={data.trendData}
              title="Campus Attendance Trend"
              subtitle="Daily attendance rate aggregated across all scheduled lecture sessions"
            />
          </section>

          <section className="lg:col-span-4 rounded-[8px] border border-border bg-surface p-4 sm:p-6 flex flex-col justify-between gap-5">
            <div>
              <div className="pb-3.5 mb-4 border-b border-border">
                <h2 className="font-display text-lg font-medium tracking-tight text-foreground">
                  Institutional Compliance
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Student distribution across 75% attendance mandate bands
                </p>
              </div>

              {data.studentBands.total === 0 ? (
                <EmptyState
                  compact
                  icon={<ClipboardCheck />}
                  title="No compliance data yet"
                  description="Student attendance bands will populate once sessions are recorded."
                  className="border-0 bg-surface-muted/50"
                />
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">
                        Compliant (≥ 75%)
                      </span>
                      <span className="font-mono-tabular text-muted-foreground">
                        {data.studentBands.compliant} students ({compliantPct}%)
                      </span>
                    </div>
                    <ComplianceBar
                      value={compliantPct}
                      target={75}
                      showTargetMarker={false}
                      size="sm"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">
                        Watch (50–74%)
                      </span>
                      <span className="font-mono-tabular text-muted-foreground">
                        {data.studentBands.watch} students ({watchPct}%)
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuenow={watchPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Watch band ${watchPct} percent`}
                      className="h-1.5 w-full rounded-[3px] bg-surface-muted border border-border overflow-hidden"
                    >
                      <div
                        className="h-full bg-status-late"
                        style={{ width: `${watchPct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">
                        Critical (&lt; 50%)
                      </span>
                      <span className="font-mono-tabular text-muted-foreground">
                        {data.studentBands.critical} students ({criticalPct}%)
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuenow={criticalPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Critical band ${criticalPct} percent`}
                      className="h-1.5 w-full rounded-[3px] bg-surface-muted border border-border overflow-hidden"
                    >
                      <div
                        className="h-full bg-status-absent"
                        style={{ width: `${criticalPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {data.lowestCourses.length > 0 ? (
              <div className="border-t border-border pt-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-[10px] font-medium uppercase text-muted-foreground">
                    Lowest-Turnout Modules
                  </span>
                  <span className="font-mono-tabular text-[10px] text-muted-foreground">
                    {data.courseBands.compliant}/{data.courseBands.total} ≥75%
                  </span>
                </div>
                <ul className="space-y-2">
                  {data.lowestCourses.map((c) => (
                    <li key={c.code}>
                      <Link
                        href={`/admin/courses/${c.code}`}
                        className="flex items-center justify-between gap-2 rounded-[6px] border border-border px-2.5 py-2 hover:bg-surface-muted/60 ledger-motion"
                      >
                        <div className="min-w-0">
                          <span className="font-mono-tabular text-xs font-medium text-primary">
                            {c.code}
                          </span>
                          <p className="text-xs text-muted-foreground truncate">
                            {c.name}
                          </p>
                        </div>
                        <StatusBadge
                          status={
                            (c.attendanceRate ?? 0) >= 75
                              ? "present"
                              : (c.attendanceRate ?? 0) >= 50
                                ? "late"
                                : "absent"
                          }
                          label={`${(c.attendanceRate ?? 0).toFixed(1)}%`}
                          size="sm"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        </div>

        {/* Course & Department Oversight */}
        <section className="rounded-[8px] border border-border bg-surface overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border px-4 sm:px-6 py-4">
            <div>
              <h2 className="font-display text-lg font-medium tracking-tight text-foreground">
                Course &amp; Registry Oversight
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Live enrollment counts, assigned faculty, sessions conducted, and 75% compliance meters.
              </p>
            </div>
            <Link
              href="/admin/courses"
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 text-xs font-medium text-primary hover:underline self-start sm:self-auto"
            >
              <span>Manage catalog</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {data.courseRows.length === 0 ? (
            <div className="p-4 sm:p-6">
              <EmptyState
                compact
                icon={<BookOpen />}
                title="No courses in the registry"
                description="Courses created in the academic registry will appear here with enrollment and attendance stats."
              />
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-muted border-b border-border">
                    <tr>
                      <th
                        scope="col"
                        className="px-6 py-3 font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground"
                      >
                        Course
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground"
                      >
                        Assigned Lecturer
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground text-right"
                      >
                        Enrolled
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground text-right"
                      >
                        Sessions
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground"
                      >
                        Attendance vs 75%
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground text-right"
                      >
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-sm">
                    {data.courseRows.map((course) => (
                      <tr
                        key={course.code}
                        className="hover:bg-surface-muted/50 ledger-motion"
                      >
                        <td className="px-6 py-3.5">
                          <Link
                            href={`/admin/courses/${course.code}`}
                            className="group inline-flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[4px]"
                          >
                            <span className="font-mono-tabular text-xs font-medium text-primary group-hover:underline">
                              {course.code}
                            </span>
                            <span className="font-medium text-foreground">
                              {course.name}
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 text-sm">
                          {course.lecturerName ? (
                            <span className="text-foreground">
                              {course.lecturerName}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Unassigned
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono-tabular text-foreground">
                          {course.enrolledCount}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono-tabular text-foreground">
                          {course.sessionsCount}
                        </td>
                        <td className="px-4 py-3.5">
                          {course.attendanceRate !== null ? (
                            <div className="flex items-center gap-3 min-w-[168px]">
                              <div className="flex-1">
                                <ComplianceBar
                                  value={course.attendanceRate}
                                  size="sm"
                                />
                              </div>
                              <StatusBadge
                                status={
                                  course.attendanceRate >= 75
                                    ? "present"
                                    : course.attendanceRate >= 50
                                      ? "late"
                                      : "absent"
                                }
                                label={`${course.attendanceRate.toFixed(1)}%`}
                                size="sm"
                              />
                            </div>
                          ) : (
                            <span className="font-mono-tabular text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          {course.status.toLowerCase() === "active" ? (
                            <span className="text-xs text-muted-foreground">
                              Active
                            </span>
                          ) : (
                            <StatusBadge status={course.status} size="sm" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Record Rows */}
              <ul className="md:hidden divide-y divide-border">
                {data.courseRows.map((course) => (
                  <li key={course.code} className="p-4">
                    <Link
                      href={`/admin/courses/${course.code}`}
                      className="block space-y-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[4px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-xs font-medium text-primary">
                          {course.code} · Sem {course.semester}
                        </span>
                        <StatusBadge status={course.status} size="sm" />
                      </div>
                      <p className="text-sm font-medium text-foreground">
                        {course.name}
                      </p>
                      {course.attendanceRate !== null ? (
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1">
                            <ComplianceBar
                              value={course.attendanceRate}
                              size="sm"
                            />
                          </div>
                          <span className="font-mono-tabular text-xs font-medium text-foreground shrink-0">
                            {course.attendanceRate.toFixed(1)}%
                          </span>
                        </div>
                      ) : null}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[11px] text-muted-foreground">
                        <span>{course.lecturerName ?? "Unassigned"}</span>
                        <span>{course.enrolledCount} enrolled</span>
                        <span>{course.sessionsCount} sessions</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {/* Faculty Directory & Load */}
        <section
          id="faculty-directory"
          className="scroll-mt-20 rounded-[8px] border border-border bg-surface overflow-hidden"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border px-4 sm:px-6 py-4">
            <div>
              <h2 className="font-display text-lg font-medium tracking-tight text-foreground">
                Faculty Directory &amp; Load
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Active lecturer accounts, course assignments, and registered devices.
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-muted-foreground">
              {data.facultyRows.length} faculty{" "}
              {data.facultyRows.length === 1 ? "member" : "members"}
            </span>
          </div>

          {data.facultyRows.length === 0 ? (
            <div className="p-4 sm:p-6">
              <EmptyState
                compact
                icon={<Briefcase />}
                title="No faculty accounts found"
                description="Registered lecturer accounts will appear here with their assigned course loads."
              />
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-muted border-b border-border">
                    <tr>
                      <th
                        scope="col"
                        className="px-6 py-3 font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground"
                      >
                        Faculty Member
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground"
                      >
                        Assigned Courses
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground text-right"
                      >
                        Devices
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground text-right"
                      >
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-sm">
                    {data.facultyRows.map((member) => (
                      <tr
                        key={member.id}
                        className="hover:bg-surface-muted/50 ledger-motion"
                      >
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-3">
                            <AvatarMonogram
                              name={member.username}
                              tone="secondary"
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="font-medium text-foreground truncate">
                                {member.username}
                              </p>
                              <p className="font-mono-tabular text-[11px] text-muted-foreground">
                                ID #{member.id}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {member.assignedCourses.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {member.assignedCourses.map((code) => (
                                <Link
                                  key={code}
                                  href={`/admin/courses/${code}`}
                                  className="inline-flex items-center rounded-[4px] border border-border bg-surface-muted px-2 py-0.5 font-mono-tabular text-xs text-primary hover:border-primary/40 hover:bg-primary-soft ledger-motion"
                                >
                                  {code}
                                </Link>
                              ))}
                            </div>
                          ) : (
                            <span className="font-mono-tabular text-xs text-muted-foreground">
                              Awaiting assignment
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-tabular text-foreground">
                          {member.deviceCount}
                        </td>
                        <td className="px-6 py-3 text-right">
                          <span className="text-xs text-muted-foreground">
                            Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Record Rows */}
              <ul className="md:hidden divide-y divide-border">
                {data.facultyRows.map((member) => (
                  <li
                    key={member.id}
                    className="p-4 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <AvatarMonogram
                        name={member.username}
                        tone="secondary"
                        size="sm"
                      />
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-medium text-foreground truncate">
                          {member.username}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-muted-foreground">
                          ID #{member.id} · {member.deviceCount}{" "}
                          {member.deviceCount === 1 ? "device" : "devices"}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-muted-foreground">
                          {member.assignedCourses.length > 0
                            ? member.assignedCourses.join(", ")
                            : "Awaiting assignment"}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0">
                      Active
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {/* Recent Campus Sessions + System Activity Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 rounded-[8px] border border-border bg-surface overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 sm:px-6 py-4">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-medium tracking-tight text-foreground">
                  Recent Campus Sessions
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Latest recorded lecture sessions from the database
                </p>
              </div>
              <Link
                href="/admin/schedule"
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap shrink-0"
              >
                <span>Schedule</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </div>

            {data.recentSessions.length === 0 ? (
              <div className="p-4 sm:p-6">
                <EmptyState
                  compact
                  icon={<CalendarClock />}
                  title="No lecture sessions yet"
                  description="Scheduled and completed campus sessions will appear here automatically."
                />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {data.recentSessions.map((sess) => {
                  const status = deriveSessionStatus(
                    sess.status,
                    sess.startedAt,
                    sess.endedAt,
                    sess.duration
                  );
                  return (
                    <li key={sess.id}>
                      <LedgerRow
                        code={sess.courseCode ?? undefined}
                        title={sess.courseName ?? "Lecture Session"}
                        meta={`${formatDateTime(sess.startedAt)} · ${sess.duration}m · ${sess.recordsCount} records`}
                        status={status}
                        href={
                          sess.courseCode
                            ? `/admin/courses/${sess.courseCode}/sessions/${sess.id}`
                            : "/admin/schedule"
                        }
                        rightSlot={
                          sess.attendanceRate !== null ? (
                            <span className="hidden sm:inline font-mono-tabular text-[11px] text-muted-foreground">
                              {sess.attendanceRate.toFixed(0)}%
                            </span>
                          ) : null
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="lg:col-span-6 rounded-[8px] border border-border bg-surface overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 sm:px-6 py-4">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-medium tracking-tight text-foreground">
                  System Activity Feed
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Recent governance, device, and course audit events
                </p>
              </div>
              <Link
                href="/admin/activities"
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap shrink-0"
              >
                <span>View log</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </div>

            {data.recentActivities.length === 0 ? (
              <div className="p-4 sm:p-6">
                <EmptyState
                  compact
                  icon={<ActivityIcon />}
                  title="No activity logged yet"
                  description="System events and administrative actions will populate this audit trail."
                />
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {data.recentActivities.map((act) => (
                  <li
                    key={act.id}
                    className="px-4 sm:px-6 py-3.5 flex items-start gap-3 hover:bg-surface-muted/40 ledger-motion"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-border bg-surface-muted">
                      {getActivityCategoryIcon(act.category)}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-sm font-medium text-foreground">
                          {act.action}
                          {act.affectedItem ? (
                            <span className="font-mono-tabular text-xs font-normal text-muted-foreground">
                              {" "}
                              · {act.affectedItem}
                            </span>
                          ) : null}
                        </p>
                        <span className="font-mono-tabular text-[11px] text-muted-foreground whitespace-nowrap">
                          {formatDateTime(act.timestamp ?? act.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {act.details}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    );
  }

  /* ==========================================================================
   * Staff / Lecturer Scoped Teaching Overview (roleId === UserRole.LECTURER)
   * ========================================================================== */
  const assigneeId = session?.user?.lecturerId ?? session?.user?.id ?? -1;
  const staffData = await getStaffDashboardData(assigneeId);
  const staffRateTone =
    staffData.attendance.numeric === null
      ? "default"
      : staffData.attendance.numeric >= 75
        ? "present"
        : "late";
  const staffRateDelta =
    staffData.attendance.numeric === null
      ? undefined
      : staffData.attendance.numeric >= 75
        ? "≥ 75% mandate"
        : "Below 75%";

  return (
    <div className="space-y-6 sm:space-y-8">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow="Staff Portal · Scoped to Assigned Courses"
        folio="TERM 2026 · FACULTY"
        title="Faculty Teaching Overview"
        subtitle="Teaching metrics, attendance trends, and lecture sessions scoped exclusively to your assigned courses."
        actions={
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
            <Link
              href="/admin/schedule"
              className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2 text-sm"
            >
              <CalendarDays
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span>My Schedule</span>
            </Link>
            <Link
              href="/admin/attendance-reports"
              className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2 text-sm"
            >
              <BarChart3
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span>Reports</span>
            </Link>
            <Link
              href="/admin/courses"
              className="btn-primary col-span-2 sm:col-span-1 inline-flex min-h-[44px] items-center justify-center gap-2 text-sm"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>My Courses</span>
            </Link>
          </div>
        }
      />

      <KpiStrip
        columns={5}
        items={[
          {
            label: "Assigned Courses",
            value: staffData.assignedCoursesCount.toLocaleString(),
            context: "Courses under your load",
            icon: <BookOpen />,
            href: "/admin/courses",
          },
          {
            label: "Enrolled Students",
            value: staffData.enrolledStudentsCount.toLocaleString(),
            context: "Across assigned courses",
            icon: <Users />,
            href: "/admin/courses",
          },
          {
            label: "Sessions Conducted",
            value: staffData.sessionsHeldCount.toLocaleString(),
            context: "Recorded lecture sessions",
            icon: <CalendarClock />,
            href: "/admin/schedule",
          },
          {
            label: "My Devices",
            value: staffData.myDevicesCount.toLocaleString(),
            context: "Authorized for your account",
            tone: "verified",
            icon: <Smartphone />,
            href: "/admin/devices",
          },
          {
            label: "Course Attendance",
            value: staffData.attendance.display,
            delta: staffRateDelta,
            context: "Scoped course average",
            tone: staffRateTone,
            icon: <ClipboardCheck />,
            href: "/admin/attendance-reports",
          },
        ]}
      />

      {staffData.assignedCoursesCount === 0 ? (
        /* Interactive Faculty Teaching Setup & Course Claim Studio */
        <StaffCourseClaimPanel
          courses={staffData.claimableCourses}
          deviceCount={staffData.myDevicesCount}
          canSelfAssign={Boolean(session?.user?.lecturerId)}
        />
      ) : (
        <>
          {/* Classroom Quick-Launch & At-Risk Students Strip */}
          <section
            aria-label="Classroom quick-launch and at-risk summary"
            className="rounded-[8px] border border-border bg-surface overflow-hidden"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border">
              <div className="lg:col-span-8 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground">
                    Classroom Quick-Launch
                  </span>
                  <span className="font-mono-tabular text-[11px] text-muted-foreground">
                    1-click live attendance roll
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {staffData.courseRows.map((course) => (
                    <Link
                      key={course.code}
                      href={`/admin/courses/${course.code}/attendance`}
                      className="btn-primary inline-flex min-h-[44px] items-center gap-2 text-xs"
                    >
                      <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Mark {course.code}</span>
                    </Link>
                  ))}
                </div>
              </div>

              <Link
                href="/admin/attendance-reports"
                className="lg:col-span-4 group flex items-center justify-between gap-3 p-4 sm:p-5 hover:bg-surface-muted/60 ledger-motion"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <UserX
                      className={
                        staffData.atRiskStudentsCount > 0
                          ? "h-4 w-4 text-status-late shrink-0"
                          : "h-4 w-4 text-status-present shrink-0"
                      }
                      aria-hidden="true"
                    />
                    <span className="font-mono-tabular text-[11px] font-medium uppercase text-muted-foreground">
                      At-Risk Students (&lt;75%)
                    </span>
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    {staffData.atRiskStudentsCount > 0
                      ? `${staffData.atRiskStudentsCount} students below attendance mandate`
                      : "No students currently below 75%"}
                  </p>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 text-muted-foreground group-hover:text-primary shrink-0"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </section>

          {/* Scoped Attendance Trend */}
          <section className="rounded-[8px] border border-border bg-surface p-4 sm:p-6">
            <DashboardAttendanceTrendLoader
              initialDataByRange={staffData.trendData}
              title="My Course Attendance Trend"
              subtitle="Attendance rates computed strictly from your assigned courses"
              emptyTitle="No scoped attendance data yet"
              emptyDescription="Once sessions are recorded for your assigned courses, your course trend will appear here."
            />
          </section>

          {/* My Assigned Courses + My Lecture Sessions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 rounded-[8px] border border-border bg-surface overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-4 sm:px-6 py-4">
                <div>
                  <h2 className="font-display text-lg font-medium tracking-tight text-foreground">
                    My Assigned Courses
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Quick access to course rosters and attendance marking
                  </p>
                </div>
                <Link
                  href="/admin/courses"
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <span>All my courses</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <ul className="divide-y divide-border">
                {staffData.courseRows.map((course) => (
                  <li
                    key={course.code}
                    className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-muted/40 ledger-motion"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-tabular text-xs font-medium text-primary">
                          {course.code}
                        </span>
                        <StatusBadge status={course.status} size="sm" />
                      </div>
                      <p className="text-sm font-medium text-foreground">
                        {course.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <span className="font-mono-tabular text-[11px] text-muted-foreground">
                          {course.enrolledCount} students ·{" "}
                          {course.sessionsCount} sessions
                        </span>
                        {course.attendanceRate !== null ? (
                          <div className="w-32 flex items-center gap-2">
                            <ComplianceBar
                              value={course.attendanceRate}
                              size="sm"
                            />
                            <span className="font-mono-tabular text-[11px] text-muted-foreground shrink-0">
                              {course.attendanceRate.toFixed(0)}%
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/admin/courses/${course.code}`}
                        className="btn-secondary inline-flex min-h-[44px] items-center px-3 text-xs font-medium"
                      >
                        Details
                      </Link>
                      <Link
                        href={`/admin/courses/${course.code}/attendance`}
                        className="btn-primary inline-flex min-h-[44px] items-center px-3 text-xs font-medium"
                      >
                        Mark Attendance
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="lg:col-span-5 rounded-[8px] border border-border bg-surface overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-4 sm:px-6 py-4">
                <div>
                  <h2 className="font-display text-lg font-medium tracking-tight text-foreground">
                    My Recent Sessions
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Lecture sessions for your assigned courses
                  </p>
                </div>
                <Link
                  href="/admin/schedule"
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <span>Schedule</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {staffData.recentSessions.length === 0 ? (
                <div className="p-4 sm:p-6">
                  <EmptyState
                    compact
                    icon={<CalendarClock />}
                    title="No lecture sessions yet"
                    description="Sessions held for your assigned courses will appear here once scheduled."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {staffData.recentSessions.map((sess) => {
                    const status = deriveSessionStatus(
                      sess.status,
                      sess.startedAt,
                      sess.endedAt,
                      sess.duration
                    );
                    return (
                      <li key={sess.id}>
                        <LedgerRow
                          code={sess.courseCode ?? undefined}
                          title={sess.courseName ?? "Lecture Session"}
                          meta={`${formatDateTime(sess.startedAt)} · ${sess.duration}m`}
                          status={status}
                          href={
                            sess.courseCode
                              ? `/admin/courses/${sess.courseCode}/sessions/${sess.id}`
                              : "/admin/schedule"
                          }
                          rightSlot={
                            sess.attendanceRate !== null ? (
                              <span className="hidden sm:inline font-mono-tabular text-[11px] text-muted-foreground">
                                {sess.attendanceRate.toFixed(0)}%
                              </span>
                            ) : null
                          }
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
