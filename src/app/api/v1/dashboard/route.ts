import { NextResponse } from 'next/server';
import { db } from '@/data/db';
import { and, eq, count } from 'drizzle-orm';
import { attendanceRecords, lectureSessions, courses, students, authorizedDevices, users } from '@/data/db/schema';
import { getCurrentUser, getCurrentUserRequired } from '@/lib/auth';
import { withErrorHandling } from '@/utils/api';
import { Students } from '@/data/models/students';
import { AuthorizedDevices } from '@/data/models/authorized-devices';

export const GET = withErrorHandling(async () => {
    const user = await getCurrentUserRequired();
    const studentId = user.studentId;
    if (!studentId) {
        return NextResponse.json({ error: { code: 403, message: 'Forbidden' } }, { status: 403 });
    }

    const student = await Students.getByUserId(user.id);
    if (!student) {
        return NextResponse.json({ error: { code: 404, message: 'Student not found' } }, { status: 404 });
    }


    const [totalClassesResult] = await db.select({ value: count() }).from(lectureSessions);
    const [attendedClassesResult] = await db.select({ value: count() }).from(attendanceRecords).where(and(eq(attendanceRecords.studentId, studentId), eq(attendanceRecords.record, 1)));

    const total = totalClassesResult.value;
    const attended = attendedClassesResult.value;
    const missed = total - attended;
    const attendanceRate = total > 0 ? (attended / total) * 100 : 0;

    const attendanceStats = [
        { label: "Total Classes", value: total },
        { label: "Attended", value: attended },
        { label: "Missed", value: missed },
        { label: "Attendance Rate", value: `${attendanceRate.toFixed(0)}%` },
    ];

    const upcomingSessions = await db.select().from(lectureSessions)
        .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
        .orderBy(lectureSessions.startedAt)
        .limit(2);

    const attendanceNotifications = upcomingSessions.map(s => ({
        message: `You have an attendance session in ${s.courses?.name}`,
        time: new Date(s.lecture_sessions.startedAt || "").toLocaleTimeString()
    }));

    const attendanceHistory = await db.select().from(attendanceRecords)
        .leftJoin(lectureSessions, eq(attendanceRecords.sessionId, lectureSessions.id))
        .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
        .where(eq(attendanceRecords.studentId, studentId))
        .orderBy(lectureSessions.startedAt)
        .limit(4);

    const attendanceActivity = attendanceHistory.map(h => ({
        detail: `${h.attendance_records.record === 1 ? 'Marked present in' : 'Missed class in'} ${h.courses?.name}`,
        time: `${new Date(h.lecture_sessions?.startedAt || "").toDateString()}, ${new Date(h.lecture_sessions?.startedAt || "").toLocaleTimeString()}`
    }));

    const authorizedDevices = await AuthorizedDevices.getByUserId(user.id);

    return NextResponse.json({
        success: true,
        data: {
            regNo: user.matricNo,
            attendanceStats,
            attendanceNotifications,
            attendanceActivity,
            deviceInfo: authorizedDevices.length > 0 ? {
                name: authorizedDevices[0].type,
                id: authorizedDevices[0].uuid,
                lastActive: new Date(authorizedDevices[0].updatedAt || "").toLocaleString()
            } : null
        }
    });
});