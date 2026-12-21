import { db } from "../db";
import {
  studentEnrollments,
  students,
  users,
  lectureSessions,
  courses,
} from "../db/schema";
import { countDistinct, inArray, eq, desc } from "drizzle-orm";

export async function getCoursesEnrollmentCount(enrolledCodes: string[]) {
  if (enrolledCodes.length === 0) return [];
  return await db
    .select({
      courseCode: studentEnrollments.courseCode,
      students: countDistinct(studentEnrollments.studentId),
    })
    .from(studentEnrollments)
    .where(inArray(studentEnrollments.courseCode, enrolledCodes))
    .groupBy(studentEnrollments.courseCode);
}

export async function getLectureSessions(enrolledCodes: string[]) {
  if (enrolledCodes.length === 0) return [];
  return await db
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
    .orderBy(desc(lectureSessions.startedAt));
}

export async function getClassRoster(courseCode: string) {
  return await db
    .select({
      id: students.id,
      matricNo: students.matricNo,
      username: users.username,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(studentEnrollments.studentId, students.id))
    .innerJoin(users, eq(students.userId, users.id))
    .where(eq(studentEnrollments.courseCode, courseCode))
    .orderBy(students.matricNo);
}
