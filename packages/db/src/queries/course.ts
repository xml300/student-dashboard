import { and, count, countDistinct, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db";
import {
  attendanceRecords,
  courseAssignments,
  courses,
  lectureSessions,
  studentEnrollments,
  students,
  users,
} from "../db/schema";

export async function getCourseAssignmentsByCodes(courseCodes: string[]) {
  if (courseCodes.length === 0) return [];
  return await db
    .select({
      courseCode: courseAssignments.courseCode,
      assigneeId: courseAssignments.assigneeId,
      lecturerName: users.username,
    })
    .from(courseAssignments)
    .leftJoin(users, eq(courseAssignments.assigneeId, users.id))
    .where(inArray(courseAssignments.courseCode, courseCodes));
}

export async function getCourseLecturers(courseCode: string) {
  return await db
    .select({
      assigneeId: courseAssignments.assigneeId,
      username: users.username,
    })
    .from(courseAssignments)
    .leftJoin(users, eq(courseAssignments.assigneeId, users.id))
    .where(eq(courseAssignments.courseCode, courseCode));
}

export async function getCourseSessionCounts(courseCodes: string[]) {
  if (courseCodes.length === 0) return [];
  return await db
    .select({
      courseCode: lectureSessions.courseCode,
      sessions: count(lectureSessions.id),
    })
    .from(lectureSessions)
    .where(inArray(lectureSessions.courseCode, courseCodes))
    .groupBy(lectureSessions.courseCode);
}

export async function getCourseAttendanceAggregates(courseCodes: string[]) {
  if (courseCodes.length === 0) return [];
  return await db
    .select({
      courseCode: lectureSessions.courseCode,
      total: count(attendanceRecords.id),
      present: sql<number>`coalesce(sum(case when ${attendanceRecords.record} = 1 then 1 else 0 end), 0)::int`,
    })
    .from(attendanceRecords)
    .innerJoin(
      lectureSessions,
      eq(attendanceRecords.sessionId, lectureSessions.id)
    )
    .where(inArray(lectureSessions.courseCode, courseCodes))
    .groupBy(lectureSessions.courseCode);
}

export async function getCourseEnrolledStudents(courseCode: string) {
  return await db
    .select({
      studentId: students.id,
      matricNo: students.matricNo,
      username: users.username,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(studentEnrollments.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(eq(studentEnrollments.courseCode, courseCode));
}

export async function getCourseEnrollmentIds(courseCode: string) {
  return await db
    .select({ studentId: studentEnrollments.studentId })
    .from(studentEnrollments)
    .where(eq(studentEnrollments.courseCode, courseCode));
}

export async function getCourseSessionsDesc(courseCode: string) {
  return await db
    .select()
    .from(lectureSessions)
    .where(eq(lectureSessions.courseCode, courseCode))
    .orderBy(desc(lectureSessions.startedAt));
}

export async function getLatestCourseSession(courseCode: string) {
  const [latest] = await db
    .select()
    .from(lectureSessions)
    .where(eq(lectureSessions.courseCode, courseCode))
    .orderBy(desc(lectureSessions.startedAt))
    .limit(1);
  return latest ?? null;
}

export async function getLatestCourseSessionByCreatedAt(courseCode: string) {
  const [latest] = await db
    .select({ sessionId: lectureSessions.id })
    .from(lectureSessions)
    .innerJoin(courses, eq(lectureSessions.courseCode, courses.code))
    .where(eq(courses.code, courseCode))
    .orderBy(desc(lectureSessions.createdAt))
    .limit(1);
  return latest ?? null;
}

export async function getCourseAttendanceWithStudents(
  courseCode: string,
  sessionId?: number
) {
  const whereClause =
    sessionId !== undefined
      ? and(
          eq(courses.code, courseCode),
          eq(attendanceRecords.sessionId, sessionId)
        )
      : eq(courses.code, courseCode);

  return await db
    .select({
      recordId: attendanceRecords.id,
      sessionId: attendanceRecords.sessionId,
      studentId: attendanceRecords.studentId,
      record: attendanceRecords.record,
      recordedAt: attendanceRecords.recordedAt,
      sessionCreatedAt: lectureSessions.createdAt,
      username: users.username,
      matricNo: students.matricNo,
    })
    .from(attendanceRecords)
    .innerJoin(
      lectureSessions,
      eq(attendanceRecords.sessionId, lectureSessions.id)
    )
    .innerJoin(students, eq(attendanceRecords.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .innerJoin(courses, eq(lectureSessions.courseCode, courses.code))
    .where(whereClause);
}

export async function getLatestCourseAttendanceWithStudents(courseCode: string) {
  return await db
    .select({
      recordId: attendanceRecords.id,
      sessionId: attendanceRecords.sessionId,
      studentId: attendanceRecords.studentId,
      record: attendanceRecords.record,
      recordedAt: attendanceRecords.recordedAt,
      sessionCreatedAt: lectureSessions.createdAt,
      username: users.username,
      matricNo: students.matricNo,
    })
    .from(attendanceRecords)
    .innerJoin(
      lectureSessions,
      eq(attendanceRecords.sessionId, lectureSessions.id)
    )
    .innerJoin(students, eq(attendanceRecords.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(
      and(
        eq(lectureSessions.courseCode, courseCode),
        eq(
          attendanceRecords.sessionId,
          sql`(SELECT ${lectureSessions.id} FROM ${lectureSessions} WHERE ${lectureSessions.courseCode} = ${courseCode} ORDER BY ${lectureSessions.createdAt} DESC LIMIT 1)`
        )
      )
    );
}

export async function getAttendanceRecordsByCourseCode(courseCode: string) {
  return await db
    .select({
      id: attendanceRecords.id,
      sessionId: attendanceRecords.sessionId,
      studentId: attendanceRecords.studentId,
      record: attendanceRecords.record,
      recordedAt: attendanceRecords.recordedAt,
      createdAt: attendanceRecords.createdAt,
      updatedAt: attendanceRecords.updatedAt,
    })
    .from(attendanceRecords)
    .innerJoin(
      lectureSessions,
      eq(attendanceRecords.sessionId, lectureSessions.id)
    )
    .where(eq(lectureSessions.courseCode, courseCode));
}

export async function getStudentEnrolledCoursesEnrollmentCount(
  studentId: number
) {
  const enrolledSubquery = db
    .select({ courseCode: studentEnrollments.courseCode })
    .from(studentEnrollments)
    .where(eq(studentEnrollments.studentId, studentId));

  return await db
    .select({
      courseCode: studentEnrollments.courseCode,
      students: countDistinct(studentEnrollments.studentId),
    })
    .from(studentEnrollments)
    .where(inArray(studentEnrollments.courseCode, enrolledSubquery))
    .groupBy(studentEnrollments.courseCode);
}

export async function getAttendanceRecordsBySessionIds(sessionIds: number[]) {
  if (sessionIds.length === 0) return [];
  return await db
    .select()
    .from(attendanceRecords)
    .where(inArray(attendanceRecords.sessionId, sessionIds));
}

export async function getAttendanceRecordsByStudentId(studentId: number) {
  return await db
    .select()
    .from(attendanceRecords)
    .where(eq(attendanceRecords.studentId, studentId));
}

export async function getCourseApiOverview(courseCode: string) {
  const [courseDetails, summaryRes, recentSessionsRaw] = await Promise.all([
    db
      .select({
        courseId: courses.code,
        courseName: courses.name,
        courseCode: courses.code,
        courseDesc: courses.desc,
        courseUnit: courses.unit,
        semester: courses.semester,
        students: countDistinct(studentEnrollments.studentId),
      })
      .from(courses)
      .leftJoin(
        studentEnrollments,
        eq(studentEnrollments.courseCode, courses.code)
      )
      .where(eq(courses.code, courseCode))
      .groupBy(courses.code),
    db.execute<{
      attendance_rate: number | null;
      last_attendance: Date | null;
      next_session: Date | null;
    }>(sql`
      SELECT
        (
          SELECT avg(ar.record) * 100
          FROM ${attendanceRecords} ar
          LEFT JOIN ${lectureSessions} ls ON ar.session_id = ls.id
          WHERE ls.course_code = ${courseCode}
        ) AS attendance_rate,
        (
          SELECT max(started_at)
          FROM ${lectureSessions}
          WHERE course_code = ${courseCode}
        ) AS last_attendance,
        (
          SELECT started_at
          FROM ${lectureSessions}
          WHERE course_code = ${courseCode} AND started_at > NOW()
          ORDER BY started_at
          LIMIT 1
        ) AS next_session
    `),
    db
      .select({
        date: lectureSessions.startedAt,
        attendees: countDistinct(attendanceRecords.studentId),
      })
      .from(lectureSessions)
      .leftJoin(
        attendanceRecords,
        eq(lectureSessions.id, attendanceRecords.sessionId)
      )
      .where(eq(lectureSessions.courseCode, courseCode))
      .groupBy(lectureSessions.id)
      .orderBy(desc(lectureSessions.startedAt))
      .limit(3),
  ]);

  if (courseDetails.length === 0) {
    return null;
  }

  const course = courseDetails[0];
  const totalStudents = Number(course.students ?? 0);
  const summary = summaryRes.rows[0];
  const recentSessionsResult = recentSessionsRaw.map((s) => {
    const attendees = Number(s.attendees ?? 0);
    const rate =
      totalStudents > 0 ? `${(attendees / totalStudents) * 100}%` : null;
    return {
      date: s.date,
      attendees,
      totalStudents,
      rate: rate as string,
    };
  });

  return {
    course,
    attendanceRate: summary?.attendance_rate ?? undefined,
    lastAttendance: summary?.last_attendance
      ? new Date(summary.last_attendance)
      : null,
    nextSession: summary?.next_session ? new Date(summary.next_session) : null,
    recentSessions: recentSessionsResult,
  };
}
