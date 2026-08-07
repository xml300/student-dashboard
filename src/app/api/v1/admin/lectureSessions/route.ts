import { NextResponse } from 'next/server';
import { db } from '@/data/db';
import { attendanceRecords, attendanceRooms, courses, authorizedDevices, lectureSessions, studentEnrollments } from '@/data/db/schema';
import { eq } from 'drizzle-orm';
import { getCurrentUserRequired } from '@/lib/auth';
import { Courses } from '@/data/models/courses';
import { Activities } from '@/data/models/activities';
import { LectureSessions } from '@/data/models/lecture-sessions';

export async function POST(req: Request) {
    const user = await getCurrentUserRequired();
    const userId = user.id;
    try {
        const { courseId } = await req.json();
        if (!courseId) {
            return NextResponse.json({ error: 'Missing courseId' }, { status: 400 });
        }

        const course = await Courses.getByCode(courseId);
        const newSession = await LectureSessions.create({
            courseId: course.id,
            duration: 2
        });
        await Activities.create({
            category: "Course Management",
            action: "Created new lecture session",
            affectedItem: courseId,
            details: `Session ${newSession.id} created for course ${courseId}`
        });

        const students = await db.select().from(studentEnrollments).innerJoin(courses, eq(courses.id, studentEnrollments.courseId))
        .where(eq(courses.courseCode, courseId));
        

        const attendRecords = [];
        for (const student of students) {
            attendRecords.push({
                    sessionId: newSession.id,
                    studentId: student.student_enrollments.studentId,
                    attendanceRecord: 0,
                });
        }
        await db.insert(attendanceRecords).values(attendRecords);

        const devices = await db.select().from(authorizedDevices).where(eq(authorizedDevices.userId, userId))
        const attendRooms = []
        for(const device of devices){
            attendRooms.push({
                sessionId: newSession.id,
                deviceUUID: device.deviceUUID,
            });
        }
        await db.insert(attendanceRooms).values(attendRooms);

        return NextResponse.json({
            success: true,
            data: {
                sessionId: newSession.id,
                sessionDatetime: newSession.sessionDatetime,
                courseId: newSession.courseId
            }
        });
    } catch (e) {
        if (e instanceof Error) {
            return NextResponse.json({ success: false, error: 'Server error: ' + e.message }, { status: 500 });
        }
        return NextResponse.json({ success: false, error: 'An unknown error occurred' }, { status: 500 });
    }
}
