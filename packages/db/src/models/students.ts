import { and, desc, eq } from "drizzle-orm";
import { db } from "../db";
import { Student, students, users, attendanceRecords, lectureSessions, courses, studentEnrollments } from "../db/schema";
import bcrypt from "bcrypt";
import { logger } from "@attendiq/shared";

interface StudentEntity {
    matricNo: string;
    password: string;
}

export const Students = {
    get: async () => {
        const allStudents = await db.select().from(students).innerJoin(users, eq(students.userId, users.id));
        return allStudents;
    },
    getById: async (id: number) => {
        const [student] = await db.select().from(students).innerJoin(users, eq(students.userId, users.id)).where(eq(students.userId, id)).limit(1);
        return student;
    },
    getByStudentId: async (studentId: number) => {
        const [student] = await db
            .select()
            .from(students)
            .innerJoin(users, eq(students.userId, users.id))
            .where(eq(students.id, studentId))
            .limit(1);
        return student;
    },
    getByUserId: async (userId: number) => {
        const [student] = await db.select().from(students).innerJoin(users, eq(students.userId, users.id)).where(eq(users.id, userId)).limit(1);
        return student;
    },
    create: async (data: StudentEntity) => {
        const trxResult = await db.transaction(async (tx) => {
            const hashedPassword = await bcrypt.hash(data.password, 10);
            const [newUser] = await tx.insert(users).values({
                username: data.matricNo,
                password: hashedPassword,
                roleId: 1
            }).returning();
            const [newStudent] = await tx.insert(students).values({
                userId: newUser.id,
                matricNo: data.matricNo
            }).returning();
            return { newUser, newStudent };
        });
        logger.debug("Created student account", {
            userId: trxResult.newUser.id,
            studentId: trxResult.newStudent.id,
        });
        return trxResult;
    },
    getByRegNo: async (regNo: string) => {
        const [student] = await db.select().from(students).innerJoin(users, eq(students.userId, users.id)).where(eq(students.matricNo, regNo)).limit(1);
        return student;
    },
    getEnrolledCourses: async (studentId: number) => {
        const sCourses = await db
            .select({
              code: courses.code,
              name: courses.name,
              desc: courses.desc,
              unit: courses.unit,
              semester: courses.semester,
              status: courses.status,
              enrollmentStatus: studentEnrollments.enrollmentStatus,
              enrollmentDate: studentEnrollments.enrollmentDate,
            })
            .from(studentEnrollments)
            .innerJoin(courses, eq(studentEnrollments.courseCode, courses.code))
            .where(eq(studentEnrollments.studentId, studentId))
            .orderBy(courses.code);
        return sCourses;
    },
    getAttendanceRecords: async (studentId: number) => {
        const records = await db
            .select({
                sessionId: attendanceRecords.sessionId,
                record: attendanceRecords.record,
            })
            .from(attendanceRecords)
            .where(eq(attendanceRecords.studentId, studentId))
        return records;
    },
    getAttendanceHistory: async (studentId: number) => {
        const rows = await db
            .select({
                id: attendanceRecords.id,
                sessionId: attendanceRecords.sessionId,
                record: attendanceRecords.record,
                recordedAt: attendanceRecords.recordedAt,
                courseCode: lectureSessions.courseCode,
                courseName: courses.name,
                startedAt: lectureSessions.startedAt,
                duration: lectureSessions.duration,
            })
            .from(attendanceRecords)
            .leftJoin(
                lectureSessions,
                eq(attendanceRecords.sessionId, lectureSessions.id)
            )
            .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
            .where(eq(attendanceRecords.studentId, studentId))
            .orderBy(desc(lectureSessions.startedAt), desc(attendanceRecords.recordedAt));
        return rows;
    },
    getAttendanceRecordsByCourse: async (studentId: number, courseCode: string) => {
        const records = await db
            .select({
                id: attendanceRecords.id,
                sessionId: attendanceRecords.sessionId,
                record: attendanceRecords.record,
                recordedAt: attendanceRecords.recordedAt,
                startedAt: lectureSessions.startedAt,
                duration: lectureSessions.duration,
            })
            .from(attendanceRecords)
            .innerJoin(
                lectureSessions,
                eq(attendanceRecords.sessionId, lectureSessions.id)
            )
            .where(
                and(
                    eq(attendanceRecords.studentId, studentId),
                    eq(lectureSessions.courseCode, courseCode)
                )
            )
        return records;
    },
    getLectureSessions: async (id: number) => {
        const lSessions = await db
            .select({
                id: lectureSessions.id,
                courseCode: lectureSessions.courseCode,
                startedAt: lectureSessions.startedAt,
                endedAt: lectureSessions.endedAt,
                duration: lectureSessions.duration,
                status: lectureSessions.status,
            })
            .from(lectureSessions)
            .innerJoin(studentEnrollments, eq(lectureSessions.courseCode, studentEnrollments.courseCode))
            .where(eq(studentEnrollments.studentId, id))
            .orderBy(desc(lectureSessions.startedAt));
        return lSessions;
    },
    update: async (id: number, data: Partial<Student>) => {
        const [updatedStudent] = await db.update(students).set(data).where(eq(students.id, id)).returning();
        return updatedStudent;
    },
    delete: async (id: number) => {
        const [deletedStudent] = await db.delete(students).where(eq(students.id, id)).returning();
        return deletedStudent;
    }
}