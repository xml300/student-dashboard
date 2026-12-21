import { eq, getTableColumns } from "drizzle-orm";
import { db } from "../db";
import { Course, courseAssignments, courses, studentEnrollments } from "../db/schema";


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
    create: async (data: typeof courses.$inferInsert) => {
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
    }
}