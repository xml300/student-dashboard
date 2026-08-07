import { db } from "@/data/db/index";
import {
  users,
  students,
  courses,
  lectureSessions,
  attendanceRecords,
  studentEnrollments,
} from "@/data/db/schema";
import { eq, countDistinct, max } from "drizzle-orm";


export async function getCourses({ studentId }: { studentId?: number } = {}) {
  if (studentId) {
    const allCourses = await db
      .select({
        id: courses.code,
        name: courses.name,
        title: courses.name,
        description: courses.desc,
        semester: courses.semester,
        status: courses.status,
        students: countDistinct(studentEnrollments.studentId),
        credits: courses.unit,
        activeSessionId: max(lectureSessions.id),
        activeSessionDatetime: max(lectureSessions.startedAt)
      })
      .from(courses)
      .innerJoin(lectureSessions, eq(lectureSessions.courseCode, courses.code))
      .leftJoin(studentEnrollments, eq(studentEnrollments.courseCode, courses.code))
      .groupBy(courses.code)
      .where(eq(studentEnrollments.studentId, studentId));
    return allCourses;
  }
  const allCourses = db
    .select({
      id: courses.code,
      name: courses.name,
      title: courses.name,
      description: courses.desc,
      semester: courses.semester,
      status: courses.status,
      credits: courses.unit
    })
    .from(courses);
  return allCourses;
}

export async function getStudents() {
  const allStudents = await db
    .select({
      studentId: students.id,
      username: users.username,
      matricNo: students.matricNo,
    })
    .from(students)
    .leftJoin(users, eq(students.userId, users.id));
  return allStudents;
}
