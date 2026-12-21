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
import { UserRole } from "@/types/auth";
import { db } from "../db";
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
} from "../db/schema";
import type { TrendRange } from "@/app/admin/DashboardAttendanceTrendLoader";
import type { AttendanceTrendPoint } from "@/components/admin/DashboardAttendanceTrend";
import type { ClaimableCourseItem } from "@/app/admin/StaffCourseClaimPanel";

export type TrendDataByRange = Record<TrendRange, AttendanceTrendPoint[]>;

export interface CourseOversightRow {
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

export interface FacultyDirectoryRow {
  id: number;
  username: string;
  assignedCourses: string[];
  deviceCount: number;
  createdAt: Date | null;
}

export interface SessionSummaryRow {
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

export interface ComplianceBands {
  compliant: number;
  watch: number;
  critical: number;
  total: number;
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

export async function getTrendDataByRange(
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

export async function getCampusAdminData() {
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

export async function getClaimableCourses(): Promise<ClaimableCourseItem[]> {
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

export async function getStaffDashboardData(assigneeId: number) {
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

export async function getAdminDashboardApiSummary() {
  const [[dashboardData], [deviceData], recentActivities] = await Promise.all([
    db
      .select({
        numStudents: countDistinct(students.id),
        attendanceRate: avg(attendanceRecords.record),
      })
      .from(users)
      .innerJoin(students, eq(students.userId, users.id))
      .leftJoin(attendanceRecords, eq(attendanceRecords.studentId, students.id)),
    db
      .select({
        numDevices: count(authorizedDevices.id),
      })
      .from(users)
      .leftJoin(authorizedDevices, eq(authorizedDevices.userId, users.id))
      .where(eq(users.id, 1)),
    db
      .select()
      .from(activities)
      .orderBy(desc(activities.createdAt))
      .limit(10),
  ]);

  return {
    numStudents: dashboardData.numStudents,
    attendanceRate: dashboardData.attendanceRate,
    numDevices: deviceData.numDevices,
    recentActivities,
  };
}
