import { eq, and } from "drizzle-orm";
import { db } from "../db";
import { courseAssignments, courses, users, User } from "../db/schema";
import bcrypt from "bcryptjs";

interface LecturerEntity {
    username: string;
    password: string;
}

const LECTURER_ROLE_ID = 2;

export const Lecturers = {
    get: async () => {
        const allLecturers = await db.select().from(users).where(eq(users.roleId, LECTURER_ROLE_ID));
        return allLecturers;
    },
    getById: async (id: number) => {
        const [lecturer] = await db.select().from(users).where(and(eq(users.id, id), eq(users.roleId, LECTURER_ROLE_ID))).limit(1);
        return lecturer;
    },
    create: async (data: LecturerEntity) => {
        const hashedPassword = await bcrypt.hash(data.password, 10);
        const [newLecturer] = await db.insert(users).values({
            username: data.username,
            password: hashedPassword,
            roleId: LECTURER_ROLE_ID,
        }).returning();
        return newLecturer;
    },
    getByUsername: async (username: string) => {
        const [lecturer] = await db.select().from(users).where(and(eq(users.username, username), eq(users.roleId, LECTURER_ROLE_ID))).limit(1);
        return lecturer;
    },
    getCourses: async (id: number) => {
        const lecturerCourses = await db.select().from(courses).innerJoin(courseAssignments, eq(courses.code, courseAssignments.courseCode)).where(eq(courseAssignments.assigneeId, id));
        return lecturerCourses;
    },
    isAssignedCourse: async (id: number, courseCode: string) => {
        const [course] = await db.select().from(courseAssignments).where(and(eq(courseAssignments.assigneeId, id), eq(courseAssignments.courseCode, courseCode))).limit(1);
        return !!course;
    },
    assignCourse: async (id: number, courseCode: string) => {
        const [course] = await db.insert(courseAssignments).values({ assigneeId: id, courseCode }).returning();
        return course;
    },
    unassignCourse: async (id: number, courseCode: string) => {
        const [course] = await db.delete(courseAssignments).where(and(eq(courseAssignments.assigneeId, id), eq(courseAssignments.courseCode, courseCode))).returning();
        return course;
    },
    update: async (id: number, data: Partial<User>) => {
        const [updatedLecturer] = await db.update(users).set(data).where(and(eq(users.id, id), eq(users.roleId, LECTURER_ROLE_ID))).returning();
        return updatedLecturer;
    },
    delete: async (id: number) => {
        const [deletedLecturer] = await db.delete(users).where(and(eq(users.id, id), eq(users.roleId, LECTURER_ROLE_ID))).returning();
        return deletedLecturer;
    }
}