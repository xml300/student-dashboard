import { eq, getTableColumns, inArray } from "drizzle-orm";
import { db } from "../db";
import {
  attendanceRecords,
  attendanceRooms,
  Course,
  courseAssignments,
  courses,
  lectureSessions,
  NewCourse,
  studentEnrollments,
} from "../db/schema";


export const Courses = {
    get: async () => {
        const allCourses = await db.select().from(courses);
        return allCourses;
    },
    getById: async (id: string) => {
        const [course] = await db.select().from(courses)
        .where(eq(courses.code, id))
        .limit(1);
        return course;
    },
    getByStudentId: async (studentId: number) => {
        const sCourses = await db.select().from(studentEnrollments)
        .innerJoin(courses, eq(studentEnrollments.courseCode, courses.code))
        .where(eq(studentEnrollments.studentId, studentId));
        return sCourses.map(c => c.courses);
    },
    create: async (data: NewCourse) => {
        const [newCourse] = await db.insert(courses).values(data).returning();
        return newCourse;
    },
    getByLecturerId: async (lecturerId: number) => {
        const lCourses = await db.select({
            ...getTableColumns(courses)
        }).from(courses)
        .innerJoin(courseAssignments, eq(courseAssignments.courseCode, courses.code))
        .where(eq(courseAssignments.assigneeId, lecturerId));
        return lCourses
    },
    getByCode: async (code: string) => {
        const [course] = await db.select().from(courses)
        .where(eq(courses.code, code))
        .limit(1);
        return course;
    },
    enrollStudent: async (code: string, studentId: number) => {
        const [enrollment] = await db.insert(studentEnrollments).values({
            courseCode: code,
            studentId: studentId
        }).returning();
        return enrollment;
    },
    update: async (code: string, data: Partial<Course>) => {
        const [updatedCourse] = await db.update(courses).set(data).where(eq(courses.code, code)).returning();
        return updatedCourse;
    },
    delete: async (code: string) => {
        const [deletedCourse] = await db.delete(courses).where(eq(courses.code, code)).returning();
        return deletedCourse;
    },
    deleteWithRelations: async (code: string) => {
        return await db.transaction(async (tx) => {
            const sessions = await tx
                .select({ id: lectureSessions.id })
                .from(lectureSessions)
                .where(eq(lectureSessions.courseCode, code));
            const sessionIds = sessions.map((s) => s.id);

            if (sessionIds.length > 0) {
                await tx
                    .delete(attendanceRooms)
                    .where(inArray(attendanceRooms.sessionId, sessionIds));
                await tx
                    .delete(attendanceRecords)
                    .where(inArray(attendanceRecords.sessionId, sessionIds));
                await tx
                    .delete(lectureSessions)
                    .where(eq(lectureSessions.courseCode, code));
            }

            await tx
                .delete(studentEnrollments)
                .where(eq(studentEnrollments.courseCode, code));
            await tx
                .delete(courseAssignments)
                .where(eq(courseAssignments.courseCode, code));

            const [deletedCourse] = await tx
                .delete(courses)
                .where(eq(courses.code, code))
                .returning();
            return deletedCourse;
        });
    }
}