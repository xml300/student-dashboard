import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "../db";
import {
  attendanceExcuses,
  courses,
  lectureSessions,
  students,
  users,
  type AttendanceExcuse,
  type NewAttendanceExcuse,
} from "../db/schema";

export const AttendanceExcuses = {
  getById: async (id: number) => {
    const [row] = await db
      .select()
      .from(attendanceExcuses)
      .where(eq(attendanceExcuses.id, id))
      .limit(1);
    return row ?? null;
  },

  getByStudentAndSession: async (studentId: number, sessionId: number) => {
    const [row] = await db
      .select()
      .from(attendanceExcuses)
      .where(
        and(
          eq(attendanceExcuses.studentId, studentId),
          eq(attendanceExcuses.sessionId, sessionId)
        )
      )
      .orderBy(desc(attendanceExcuses.createdAt))
      .limit(1);
    return row ?? null;
  },

  listForStudent: async (studentId: number) => {
    return await db
      .select({
        id: attendanceExcuses.id,
        studentId: attendanceExcuses.studentId,
        sessionId: attendanceExcuses.sessionId,
        courseCode: lectureSessions.courseCode,
        courseName: courses.name,
        sessionStartedAt: lectureSessions.startedAt,
        reason: attendanceExcuses.reason,
        attachmentName: attendanceExcuses.attachmentName,
        attachmentMime: attendanceExcuses.attachmentMime,
        attachmentSize: attendanceExcuses.attachmentSize,
        hasAttachment: attendanceExcuses.attachmentKey,
        status: attendanceExcuses.status,
        reviewNote: attendanceExcuses.reviewNote,
        reviewedAt: attendanceExcuses.reviewedAt,
        createdAt: attendanceExcuses.createdAt,
      })
      .from(attendanceExcuses)
      .innerJoin(
        lectureSessions,
        eq(attendanceExcuses.sessionId, lectureSessions.id)
      )
      .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
      .where(eq(attendanceExcuses.studentId, studentId))
      .orderBy(desc(attendanceExcuses.createdAt));
  },

  listForAdmin: async (filters?: {
    courseCodes?: string[];
    courseCode?: string;
    status?: string;
  }) => {
    const conditions = [];
    if (filters?.courseCode) {
      conditions.push(eq(lectureSessions.courseCode, filters.courseCode));
    } else if (filters?.courseCodes) {
      if (filters.courseCodes.length === 0) return [];
      conditions.push(inArray(lectureSessions.courseCode, filters.courseCodes));
    }
    if (filters?.status) {
      conditions.push(eq(attendanceExcuses.status, filters.status));
    }

    const baseQuery = db
      .select({
        id: attendanceExcuses.id,
        studentId: attendanceExcuses.studentId,
        studentName: users.username,
        matricNo: students.matricNo,
        sessionId: attendanceExcuses.sessionId,
        courseCode: lectureSessions.courseCode,
        courseName: courses.name,
        sessionStartedAt: lectureSessions.startedAt,
        reason: attendanceExcuses.reason,
        attachmentKey: attendanceExcuses.attachmentKey,
        attachmentName: attendanceExcuses.attachmentName,
        attachmentMime: attendanceExcuses.attachmentMime,
        attachmentSize: attendanceExcuses.attachmentSize,
        status: attendanceExcuses.status,
        reviewedBy: attendanceExcuses.reviewedBy,
        reviewedAt: attendanceExcuses.reviewedAt,
        reviewNote: attendanceExcuses.reviewNote,
        createdAt: attendanceExcuses.createdAt,
      })
      .from(attendanceExcuses)
      .innerJoin(students, eq(attendanceExcuses.studentId, students.id))
      .innerJoin(users, eq(students.userId, users.id))
      .innerJoin(
        lectureSessions,
        eq(attendanceExcuses.sessionId, lectureSessions.id)
      )
      .leftJoin(courses, eq(lectureSessions.courseCode, courses.code));

    const query =
      conditions.length > 0 ? baseQuery.where(and(...conditions)) : baseQuery;

    return await query.orderBy(desc(attendanceExcuses.createdAt));
  },

  create: async (data: NewAttendanceExcuse) => {
    const [created] = await db
      .insert(attendanceExcuses)
      .values(data)
      .returning();
    return created;
  },

  update: async (id: number, data: Partial<AttendanceExcuse>) => {
    const [updated] = await db
      .update(attendanceExcuses)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(attendanceExcuses.id, id))
      .returning();
    return updated ?? null;
  },
};
