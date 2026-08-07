import { NextResponse, NextRequest } from 'next/server';
import { db } from "@/data/db/index";
import { courses, lectureSessions, attendanceRecords, studentEnrollments } from "@/data/db/schema";
import { and, eq, sql, countDistinct, max, desc } from "drizzle-orm";

export async function GET(request: NextRequest, { params }: { params: Promise<{ courseId: string }> }) {
    const courseId = (await params).courseId;

    try {
        const courseDetails = await db.select({
            courseId: courses.code,
            courseName: courses.name,
            courseCode: courses.code,
            courseDesc: courses.desc,
            courseUnit: courses.unit,
            semester: courses.semester,
            students: countDistinct(studentEnrollments.studentId),
        })
            .from(courses)
            .leftJoin(studentEnrollments, eq(studentEnrollments.courseCode, courses.code))
            .where(eq(courses.code, courseId))
            .groupBy(courses.code);

        if (courseDetails.length === 0) {
            return NextResponse.json({ error: 'Course not found' }, { status: 404 });
        }

        const attendanceRateResult = await db.select({
            attendanceRate: sql<number>`avg(${attendanceRecords.record}) * 100`,
        })
            .from(attendanceRecords)
            .leftJoin(lectureSessions, eq(attendanceRecords.sessionId, lectureSessions.id))
            .where(eq(lectureSessions.courseCode, courseDetails[0].courseId));

        const lastAttendanceResult = await db.select({
            lastAttendance: max(lectureSessions.startedAt),
        })
            .from(lectureSessions)
            .where(eq(lectureSessions.courseCode, courseDetails[0].courseId));

        const nextSessionResult = await db.select({
            nextSession: lectureSessions.startedAt,
        })
            .from(lectureSessions)
            .where(and(eq(lectureSessions.courseCode, courseDetails[0].courseId), sql`${lectureSessions.startedAt} > NOW()`))
            .orderBy(lectureSessions.startedAt)
            .limit(1);

        const recentSessionsResult = await db.select({
            date: lectureSessions.startedAt,
            attendees: countDistinct(attendanceRecords.studentId),
            totalStudents: sql<number>`(SELECT count(*) FROM ${studentEnrollments} WHERE ${studentEnrollments.courseCode} = ${courseDetails[0].courseId})`,
            rate: sql<string>`(CAST(count(DISTINCT ${attendanceRecords.studentId}) AS REAL) / (SELECT count(*) FROM ${studentEnrollments} WHERE ${studentEnrollments.courseCode} = ${courseDetails[0].courseId}) * 100) || '%'`,
        })
            .from(lectureSessions)
            .leftJoin(attendanceRecords, eq(lectureSessions.id, attendanceRecords.sessionId))
            .where(eq(lectureSessions.courseCode, courseDetails[0].courseId))
            .groupBy(lectureSessions.id)
            .orderBy(desc(lectureSessions.startedAt))
            .limit(3);

        const course = {
            ...courseDetails[0],
            title: courseDetails[0].courseName,
            attendanceRate: Number(attendanceRateResult[0]?.attendanceRate).toFixed(2) + '%' || 'N/A',
            lastAttendance: lastAttendanceResult[0]?.lastAttendance || 'N/A',
            nextSession: nextSessionResult[0]?.nextSession || 'N/A',
            recentSessions: recentSessionsResult,
        };

        return NextResponse.json(course);
    } catch (error) {
        console.error('Error fetching course details:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
