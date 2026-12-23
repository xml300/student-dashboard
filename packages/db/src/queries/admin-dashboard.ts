import {
  and,
  avg,
  count,
  countDistinct,
  desc,
  eq,
  gte,
  inArray,
  sql,
} from "drizzle-orm";
import {
  UserRole,
  type TrendRange,
  type AttendanceTrendPoint,
  type ClaimableCourseItem,
} from "@attendiq/shared";
import { db } from "../db";
import {
  activities,
  attendanceRecords,
  authorizedDevices,
  courseAssignments,
  courseAttendanceSettings,
  courses,
  lectureSessions,
  studentEnrollments,
  students,
  users,
} from "../db/schema";

const weightedRateDrizzleExpr = sql<string | null>`
  CASE
    WHEN COUNT(${attendanceRecords.id}) FILTER (
      WHERE NOT (${attendanceRecords.record} = 2 AND COALESCE(${courseAttendanceSettings.excusedPolicy}, 'exclude') = 'exclude')
    ) = 0 THEN NULL
    ELSE (
      SUM(
        CASE
          WHEN ${attendanceRecords.record} = 1 THEN 1.0
          WHEN ${attendanceRecords.record} = 3 THEN COALESCE(${courseAttendanceSettings.lateWeight}, 0.5)
          WHEN ${attendanceRecords.record} = 2 AND COALESCE(${courseAttendanceSettings.excusedPolicy}, 'exclude') = 'present' THEN 1.0
          ELSE 0.0
        END
      )::float
      / NULLIF(
        COUNT(${attendanceRecords.id}) FILTER (
          WHERE NOT (${attendanceRecords.record} = 2 AND COALESCE(${courseAttendanceSettings.excusedPolicy}, 'exclude') = 'exclude')
        ),
        0
      )
    )
  END
`;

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
      avgRate: weightedRateDrizzleExpr,
    })
    .from(lectureSessions)
    .innerJoin(
      attendanceRecords,
      eq(attendanceRecords.sessionId, lectureSessions.id)
    )
    .leftJoin(
      courseAttendanceSettings,
      eq(courseAttendanceSettings.courseCode, lectureSessions.courseCode)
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
    kpiRes,
    courseOversightRes,
    facultyRes,
    recentSessionsRaw,
    recentActivities,
    trendData,
  ] = await Promise.all([
    db.execute<{
      total_students: number;
      overall_attendance: string | null;
      authorized_device_count: number;
      revoked_device_count: number;
      student_compliant: number;
      student_watch: number;
      student_critical: number;
    }>(sql`
      WITH weighted_records AS (
        SELECT
          ar.student_id,
          CASE
            WHEN ar.record = 1 THEN 1.0
            WHEN ar.record = 3 THEN COALESCE(cas.late_weight, 0.5)
            WHEN ar.record = 2 AND COALESCE(cas.excused_policy, 'exclude') = 'present' THEN 1.0
            ELSE 0.0
          END AS score,
          NOT (ar.record = 2 AND COALESCE(cas.excused_policy, 'exclude') = 'exclude') AS counted
        FROM ${attendanceRecords} ar
        INNER JOIN ${lectureSessions} ls ON ar.session_id = ls.id
        LEFT JOIN ${courseAttendanceSettings} cas ON cas.course_code = ls.course_code
      ),
      student_rates AS (
        SELECT
          student_id,
          (SUM(CASE WHEN counted THEN score ELSE 0 END)::float / NULLIF(COUNT(*) FILTER (WHERE counted), 0)) * 100 AS pct
        FROM weighted_records
        GROUP BY student_id
      ),
      device_agg AS (
        SELECT
          count(*) FILTER (
            WHERE lower(trim(coalesce(status, ''))) IN ('revoked', 'blocked', 'inactive')
          )::int AS revoked_count,
          count(*) FILTER (
            WHERE lower(trim(coalesce(status, ''))) NOT IN ('revoked', 'blocked', 'inactive')
          )::int AS authorized_count
        FROM ${authorizedDevices}
      )
      SELECT
        (SELECT count(*)::int FROM ${students}) AS total_students,
        (SELECT SUM(CASE WHEN counted THEN score ELSE 0 END)::float / NULLIF(COUNT(*) FILTER (WHERE counted), 0) FROM weighted_records) AS overall_attendance,
        (SELECT authorized_count FROM device_agg) AS authorized_device_count,
        (SELECT revoked_count FROM device_agg) AS revoked_device_count,
        (SELECT count(*) FILTER (WHERE pct >= 75)::int FROM student_rates) AS student_compliant,
        (SELECT count(*) FILTER (WHERE pct >= 50 AND pct < 75)::int FROM student_rates) AS student_watch,
        (SELECT count(*) FILTER (WHERE pct < 50)::int FROM student_rates) AS student_critical
    `),
    db.execute<{
      code: string;
      name: string;
      status: string;
      semester: number;
      unit: number;
      lecturer_name: string | null;
      enrolled_count: number;
      sessions_count: number;
      avg_rate: string | null;
    }>(sql`
      SELECT
        c.code,
        c.name,
        c.status,
        c.semester,
        c.unit,
        (
          SELECT u.username
          FROM ${courseAssignments} ca
          LEFT JOIN ${users} u ON ca.assignee_id = u.id
          WHERE ca.course_code = c.code AND u.username IS NOT NULL
          LIMIT 1
        ) AS lecturer_name,
        COALESCE(e.enrolled_count, 0)::int AS enrolled_count,
        COALESCE(s.sessions_count, 0)::int AS sessions_count,
        a.avg_rate AS avg_rate
      FROM ${courses} c
      LEFT JOIN (
        SELECT course_code, count(DISTINCT student_id)::int AS enrolled_count
        FROM ${studentEnrollments}
        GROUP BY course_code
      ) e ON e.course_code = c.code
      LEFT JOIN (
        SELECT course_code, count(id)::int AS sessions_count
        FROM ${lectureSessions}
        GROUP BY course_code
      ) s ON s.course_code = c.code
      LEFT JOIN (
        SELECT
          ls.course_code,
          SUM(
            CASE
              WHEN ar.record = 1 THEN 1.0
              WHEN ar.record = 3 THEN COALESCE(cas.late_weight, 0.5)
              WHEN ar.record = 2 AND COALESCE(cas.excused_policy, 'exclude') = 'present' THEN 1.0
              ELSE 0.0
            END
          )::float
          / NULLIF(
            COUNT(*) FILTER (
              WHERE NOT (ar.record = 2 AND COALESCE(cas.excused_policy, 'exclude') = 'exclude')
            ),
            0
          ) AS avg_rate
        FROM ${lectureSessions} ls
        INNER JOIN ${attendanceRecords} ar ON ar.session_id = ls.id
        LEFT JOIN ${courseAttendanceSettings} cas ON cas.course_code = ls.course_code
        GROUP BY ls.course_code
      ) a ON a.course_code = c.code
      ORDER BY c.code
    `),
    db.execute<{
      id: number;
      username: string;
      created_at: Date | null;
      assigned_courses: string[] | null;
      device_count: number;
    }>(sql`
      SELECT
        u.id,
        u.username,
        u.created_at,
        COALESCE(
          (
            SELECT array_agg(ca.course_code ORDER BY ca.course_code)
            FROM ${courseAssignments} ca
            WHERE ca.assignee_id = u.id AND ca.course_code IS NOT NULL
          ),
          ARRAY[]::varchar[]
        ) AS assigned_courses,
        COALESCE(d.device_count, 0)::int AS device_count
      FROM ${users} u
      LEFT JOIN (
        SELECT user_id, count(uuid)::int AS device_count
        FROM ${authorizedDevices}
        GROUP BY user_id
      ) d ON d.user_id = u.id
      WHERE u.role_id = ${UserRole.LECTURER}
      ORDER BY u.username
    `),
    db
      .select({
        id: lectureSessions.id,
        courseCode: lectureSessions.courseCode,
        courseName: courses.name,
        startedAt: lectureSessions.startedAt,
        endedAt: lectureSessions.endedAt,
        duration: lectureSessions.duration,
        status: lectureSessions.status,
        avgRate: weightedRateDrizzleExpr,
        recordsCount: count(attendanceRecords.id),
      })
      .from(lectureSessions)
      .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
      .leftJoin(
        attendanceRecords,
        eq(attendanceRecords.sessionId, lectureSessions.id)
      )
      .leftJoin(
        courseAttendanceSettings,
        eq(courseAttendanceSettings.courseCode, lectureSessions.courseCode)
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

  const kpi = kpiRes.rows[0];
  const courseRows: CourseOversightRow[] = courseOversightRes.rows.map((c) => ({
    code: c.code,
    name: c.name,
    status: c.status,
    semester: Number(c.semester),
    unit: Number(c.unit),
    lecturerName: c.lecturer_name ?? null,
    enrolledCount: Number(c.enrolled_count ?? 0),
    sessionsCount: Number(c.sessions_count ?? 0),
    attendanceRate: formatPercent(c.avg_rate).numeric,
  }));

  const facultyRows: FacultyDirectoryRow[] = facultyRes.rows.map((u) => ({
    id: Number(u.id),
    username: u.username,
    assignedCourses: Array.isArray(u.assigned_courses)
      ? u.assigned_courses
      : [],
    deviceCount: Number(u.device_count ?? 0),
    createdAt: u.created_at ? new Date(u.created_at) : null,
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

  const authorizedDeviceCount = Number(kpi?.authorized_device_count ?? 0);
  const revokedDeviceCount = Number(kpi?.revoked_device_count ?? 0);
  const totalDevices = authorizedDeviceCount + revokedDeviceCount;

  const unassignedCoursesCount = courseRows.filter(
    (c) => !c.lecturerName
  ).length;
  const mandateBreachCoursesCount = courseRows.filter(
    (c) => c.attendanceRate !== null && c.attendanceRate < 75
  ).length;

  const studentCompliant = Number(kpi?.student_compliant ?? 0);
  const studentWatch = Number(kpi?.student_watch ?? 0);
  const studentCritical = Number(kpi?.student_critical ?? 0);
  const studentBands: ComplianceBands = {
    compliant: studentCompliant,
    watch: studentWatch,
    critical: studentCritical,
    total: studentCompliant + studentWatch + studentCritical,
  };

  const courseRates = courseRows
    .map((c) => c.attendanceRate)
    .filter((n): n is number => n !== null);
  const courseBands = computeComplianceBands(courseRates);

  const lowestCourses = [...courseRows]
    .filter((c) => c.attendanceRate !== null)
    .sort((a, b) => (a.attendanceRate ?? 100) - (b.attendanceRate ?? 100))
    .slice(0, 3);

  const attendance = formatPercent(kpi?.overall_attendance);

  return {
    totalStudents: Number(kpi?.total_students ?? 0),
    activeFaculty: facultyRows.length,
    totalCourses: courseRows.length,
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
          value: weightedRateDrizzleExpr,
        })
        .from(lectureSessions)
        .innerJoin(
          attendanceRecords,
          eq(attendanceRecords.sessionId, lectureSessions.id)
        )
        .leftJoin(
          courseAttendanceSettings,
          eq(courseAttendanceSettings.courseCode, lectureSessions.courseCode)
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
  const startDate = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);

  const [courseStatsRes, kpiRes, recentSessionsRaw, trendSessionRates] =
    await Promise.all([
      db.execute<{
        code: string;
        name: string;
        status: string;
        semester: number;
        unit: number;
        enrolled_count: number;
        sessions_count: number;
        avg_rate: string | null;
      }>(sql`
        SELECT
          c.code,
          c.name,
          c.status,
          c.semester,
          c.unit,
          COALESCE(e.enrolled_count, 0)::int AS enrolled_count,
          COALESCE(s.sessions_count, 0)::int AS sessions_count,
          a.avg_rate AS avg_rate
        FROM ${courseAssignments} ca
        INNER JOIN ${courses} c ON ca.course_code = c.code
        LEFT JOIN (
          SELECT course_code, count(DISTINCT student_id)::int AS enrolled_count
          FROM ${studentEnrollments}
          GROUP BY course_code
        ) e ON e.course_code = c.code
        LEFT JOIN (
          SELECT course_code, count(id)::int AS sessions_count
          FROM ${lectureSessions}
          GROUP BY course_code
        ) s ON s.course_code = c.code
        LEFT JOIN (
          SELECT
            ls.course_code,
            SUM(
              CASE
                WHEN ar.record = 1 THEN 1.0
                WHEN ar.record = 3 THEN COALESCE(cas.late_weight, 0.5)
                WHEN ar.record = 2 AND COALESCE(cas.excused_policy, 'exclude') = 'present' THEN 1.0
                ELSE 0.0
              END
            )::float
            / NULLIF(
              COUNT(*) FILTER (
                WHERE NOT (ar.record = 2 AND COALESCE(cas.excused_policy, 'exclude') = 'exclude')
              ),
              0
            ) AS avg_rate
          FROM ${lectureSessions} ls
          INNER JOIN ${attendanceRecords} ar ON ar.session_id = ls.id
          LEFT JOIN ${courseAttendanceSettings} cas ON cas.course_code = ls.course_code
          GROUP BY ls.course_code
        ) a ON a.course_code = c.code
        WHERE ca.assignee_id = ${assigneeId}
        ORDER BY c.code
      `),
      db.execute<{
        my_devices_count: number;
        enrolled_students_count: number;
        overall_attendance: string | null;
        at_risk_students_count: number;
      }>(sql`
        WITH assigned AS (
          SELECT course_code
          FROM ${courseAssignments}
          WHERE assignee_id = ${assigneeId}
        ),
        weighted_records AS (
          SELECT
            ar.student_id,
            CASE
              WHEN ar.record = 1 THEN 1.0
              WHEN ar.record = 3 THEN COALESCE(cas.late_weight, 0.5)
              WHEN ar.record = 2 AND COALESCE(cas.excused_policy, 'exclude') = 'present' THEN 1.0
              ELSE 0.0
            END AS score,
            NOT (ar.record = 2 AND COALESCE(cas.excused_policy, 'exclude') = 'exclude') AS counted
          FROM ${attendanceRecords} ar
          INNER JOIN ${lectureSessions} ls ON ar.session_id = ls.id
          LEFT JOIN ${courseAttendanceSettings} cas ON cas.course_code = ls.course_code
          WHERE ls.course_code IN (SELECT course_code FROM assigned)
        ),
        student_rates AS (
          SELECT
            student_id,
            (SUM(CASE WHEN counted THEN score ELSE 0 END)::float / NULLIF(COUNT(*) FILTER (WHERE counted), 0)) * 100 AS pct
          FROM weighted_records
          GROUP BY student_id
        )
        SELECT
          (SELECT count(*)::int FROM ${authorizedDevices} WHERE user_id = ${assigneeId}) AS my_devices_count,
          (SELECT count(DISTINCT student_id)::int FROM ${studentEnrollments} WHERE course_code IN (SELECT course_code FROM assigned)) AS enrolled_students_count,
          (SELECT SUM(CASE WHEN counted THEN score ELSE 0 END)::float / NULLIF(COUNT(*) FILTER (WHERE counted), 0) FROM weighted_records) AS overall_attendance,
          (SELECT count(*)::int FROM student_rates WHERE pct < 75) AS at_risk_students_count
      `),
      db
        .select({
          id: lectureSessions.id,
          courseCode: lectureSessions.courseCode,
          courseName: courses.name,
          startedAt: lectureSessions.startedAt,
          endedAt: lectureSessions.endedAt,
          duration: lectureSessions.duration,
          status: lectureSessions.status,
          avgRate: weightedRateDrizzleExpr,
          recordsCount: count(attendanceRecords.id),
        })
        .from(lectureSessions)
        .innerJoin(
          courseAssignments,
          eq(courseAssignments.courseCode, lectureSessions.courseCode)
        )
        .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
        .leftJoin(
          attendanceRecords,
          eq(attendanceRecords.sessionId, lectureSessions.id)
        )
        .leftJoin(
          courseAttendanceSettings,
          eq(courseAttendanceSettings.courseCode, lectureSessions.courseCode)
        )
        .where(eq(courseAssignments.assigneeId, assigneeId))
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
        .select({
          sessionId: lectureSessions.id,
          startedAt: lectureSessions.startedAt,
          avgRate: weightedRateDrizzleExpr,
        })
        .from(lectureSessions)
        .innerJoin(
          courseAssignments,
          eq(courseAssignments.courseCode, lectureSessions.courseCode)
        )
        .innerJoin(
          attendanceRecords,
          eq(attendanceRecords.sessionId, lectureSessions.id)
        )
        .leftJoin(
          courseAttendanceSettings,
          eq(courseAttendanceSettings.courseCode, lectureSessions.courseCode)
        )
        .where(
          and(
            eq(courseAssignments.assigneeId, assigneeId),
            gte(lectureSessions.startedAt, startDate)
          )
        )
        .groupBy(lectureSessions.id, lectureSessions.startedAt),
    ]);

  const kpi = kpiRes.rows[0];
  const myDevicesCount = Number(kpi?.my_devices_count ?? 0);

  if (courseStatsRes.rows.length === 0) {
    const claimableCourses = await getClaimableCourses();
    return {
      assignedCoursesCount: 0,
      enrolledStudentsCount: 0,
      sessionsHeldCount: 0,
      myDevicesCount,
      atRiskStudentsCount: 0,
      attendance: { display: "—", numeric: null },
      courseRows: [] as CourseOversightRow[],
      recentSessions: [] as SessionSummaryRow[],
      trendData: { weekly: [], monthly: [], semester: [] } as TrendDataByRange,
      claimableCourses,
    };
  }

  const courseRows: CourseOversightRow[] = courseStatsRes.rows.map((c) => ({
    code: c.code,
    name: c.name,
    status: c.status,
    semester: Number(c.semester),
    unit: Number(c.unit),
    lecturerName: null,
    enrolledCount: Number(c.enrolled_count ?? 0),
    sessionsCount: Number(c.sessions_count ?? 0),
    attendanceRate: formatPercent(c.avg_rate).numeric,
  }));

  const sessionsHeldCount = courseRows.reduce(
    (acc, c) => acc + c.sessionsCount,
    0
  );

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

  const trendData: TrendDataByRange = {
    weekly: buildTrendBuckets(trendSessionRates, 7),
    monthly: buildTrendBuckets(trendSessionRates, 30),
    semester: buildTrendBuckets(trendSessionRates, 120),
  };

  return {
    assignedCoursesCount: courseRows.length,
    enrolledStudentsCount: Number(kpi?.enrolled_students_count ?? 0),
    sessionsHeldCount,
    myDevicesCount,
    atRiskStudentsCount: Number(kpi?.at_risk_students_count ?? 0),
    attendance: formatPercent(kpi?.overall_attendance),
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
        numDevices: count(authorizedDevices.uuid),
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
