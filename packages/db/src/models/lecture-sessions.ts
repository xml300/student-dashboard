import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { lectureSessions, LectureSession, attendanceRecords, attendanceRooms, NewLectureSession } from "../db/schema";


export const LectureSessions = {
    get: async () => {
        const allSessions = await db.select().from(lectureSessions);
        return allSessions;
    },
    getById: async (id: number) => {
        const [session] = await db.select().from(lectureSessions).where(eq(lectureSessions.id, id)).limit(1);
        return session;
    },
    create: async (data: NewLectureSession) => {
        const [newSession] = await db.insert(lectureSessions).values(data).returning();
        return newSession;
    },
    getByCourseId: async (courseCode: string) => {
        const courseSessions = await db.select().from(lectureSessions).where(eq(lectureSessions.courseCode, courseCode));
        return courseSessions;
    },
    getAttendanceRooms: async (id: number) => {
        const rooms = await db.select().from(attendanceRooms).where(eq(attendanceRooms.sessionId, id));
        return rooms;
    },
    getRecords: async (id: number) => {
        const records = await db.select().from(attendanceRecords).where(eq(attendanceRecords.sessionId, id));
        return records;
    },
    getRecordByStudentId: async (sessionId: number, studentId: number) => {
        const [record] = await db.select().from(attendanceRecords)
            .where(and(
                eq(attendanceRecords.sessionId, sessionId),
                eq(attendanceRecords.studentId, studentId)
            ))
            .limit(1);
        return record;
    },
    markRecord: async (
        id: number,
        studentId: number,
        attendanceRecord: number,
        options?: {
            checkInMethod?: string | null;
            remarks?: string | null;
            updatedBy?: number | null;
        }
    ) => {
        const [existing] = await db.select({ id: attendanceRecords.id })
        .from(attendanceRecords)
        .where(and(
            eq(attendanceRecords.sessionId, id), 
            eq(attendanceRecords.studentId, studentId)
        ));

        if(existing){
            const updatePayload: Partial<typeof attendanceRecords.$inferInsert> = {
                record: attendanceRecord,
                recordedAt: new Date(),
            };
            if (options?.checkInMethod !== undefined) {
                updatePayload.checkInMethod = options.checkInMethod;
            }
            if (options?.remarks !== undefined) {
                updatePayload.remarks = options.remarks;
            }
            if (options?.updatedBy !== undefined) {
                updatePayload.updatedBy = options.updatedBy;
            }
            return await db.update(attendanceRecords).set(updatePayload)
                .where(eq(attendanceRecords.id, existing.id))
                .returning({recordId: attendanceRecords.id});
        }

        
        const [newRecord] = await db.insert(attendanceRecords).values({
            sessionId: id,
            studentId: studentId,
            record: attendanceRecord,
            checkInMethod: options?.checkInMethod ?? null,
            remarks: options?.remarks ?? null,
            updatedBy: options?.updatedBy ?? null,
        }).returning({ recordId: attendanceRecords.id });
        return newRecord;
    },
    update: async (id: number, data: Partial<LectureSession>) => {
        const [updatedSession] = await db.update(lectureSessions).set(data).where(eq(lectureSessions.id, id)).returning();
        return updatedSession;
    },
    delete: async (id: number) => {
        const [deletedSession] = await db.delete(lectureSessions).where(eq(lectureSessions.id, id)).returning();
        return deletedSession;
    }
}