import { eq, and } from "drizzle-orm";
import { db } from "../db";
import { courseAssignments, courses, Lecturer, lecturers, users } from "../db/schema";
import bcrypt from "bcryptjs";

interface LecturerEntity {
    username: string;
    password: string;
}

export const Lecturers = {
    get: async () => {
        const allLecturers = await db.select().from(lecturers).innerJoin(users, eq(lecturers.userId, users.id));
        return allLecturers;
    },
    getById: async (id: number) => {
        const [lecturer] = await db.select().from(lecturers).innerJoin(users, eq(lecturers.userId, users.id)).where(eq(lecturers.id, id)).limit(1);
        return lecturer;
    },
    create: async (data: LecturerEntity) => {
        const trxResult = await db.transaction(async (tx) => {
            const hashedPassword = await bcrypt.hash(data.password, 10);
            const [newUser] = await tx.insert(users).values({
                username: data.username,
                password: hashedPassword,
                userType: 1
            }).returning();
            const [newLecturer] = await tx.insert(lecturers).values({
                userId: newUser.id,
                
            }).returning();
            return {newUser, newLecturer};
        });
        return trxResult;
    },
    getByUserId: async (userId: number) => {
        const [lecturer] = await db.select().from(lecturers).innerJoin(users, eq(lecturers.userId, users.id)).where(eq(lecturers.userId, userId)).limit(1);
        return lecturer;
    },
    getByUsername: async (username: string) => {
        const [lecturer] = await db.select().from(lecturers).innerJoin(users, eq(lecturers.userId, users.id)).where(eq(users.username, username)).limit(1);
        return lecturer;
    },
    getCourses: async (id: number) => {
        const lecturerCourses = await db.select().from(courses).innerJoin(courseAssignments, eq(courses.code, courseAssignments.courseCode)).where(eq(courseAssignments.lecturerId, id));
        return lecturerCourses;
    },
    isAssignedCourse: async (id: number, courseCode: string) => {
        const [course] = await db.select().from(courseAssignments).where(and(eq(courseAssignments.lecturerId, id), eq(courseAssignments.courseCode, courseCode))).limit(1);
        return !!course;
    },
    assignCourse: async (id: number, courseCode: string) => {
        const [course] = await db.insert(courseAssignments).values({ lecturerId: id, courseCode: courseCode }).returning();
        return course;
    },
    unassignCourse: async (id: number, courseCode: string) => {
        const [course] = await db.delete(courseAssignments).where(and(eq(courseAssignments.lecturerId, id), eq(courseAssignments.courseCode, courseCode))).returning();
        return course;
    },
    update: async (id: number, data: Partial<Lecturer>) => {
        const [updatedLecturer] = await db.update(lecturers).set(data).where(eq(lecturers.id, id)).returning();
        return updatedLecturer;
    },
    delete: async (id: number) => {
        const [deletedLecturer] = await db.delete(lecturers).where(eq(lecturers.id, id)).returning();
        return deletedLecturer;
    } 
}