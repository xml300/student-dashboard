import { NextResponse } from 'next/server';
import { db } from '@/data/db';
import { lecturers, users, courses, courseAssignments, lectureSessions, authorizedDevices, studentEnrollments } from '@/data/db/schema';
import { eq, inArray, desc, sql } from 'drizzle-orm';
import { getCurrentUser, getCurrentUserRequired } from '@/lib/auth';
import { Activities } from '@/data/models/activities';
import { Lecturers } from '@/data/models/lecturers';
import { Users } from '@/data/models/users';
import { AuthorizedDevices } from '@/data/models/authorized-devices';


export async function GET() {
  const userSession = await getCurrentUserRequired();
  const lecturerId = userSession.lecturerId;
  const userId = userSession.id;

  if (!lecturerId) {
    return NextResponse.json({ message: "No Lecturer Assigned" }, { status: 404 });
  }
  const user = await Users.getById(userId);


  const courseRows = await db.select({
    course: courses,
    assignment: courseAssignments,
  })
    .from(courses)
    .innerJoin(courseAssignments, eq(courses.code, courseAssignments.courseCode))
    .where(eq(courseAssignments.lecturerId, lecturerId));


  const coursesData = await Promise.all(courseRows.map(async ({ course }) => {

    const enrollments = await db.select().from(studentEnrollments).where(eq(studentEnrollments.courseCode, course.code));
    const students = enrollments.length;

    const sessions = await db.select().from(lectureSessions).where(eq(lectureSessions.courseCode, course.code));

    const attendanceRate = 0;
    return {
      code: course.code,
      name: course.name,
      students,
      sessions: sessions.length,
      attendanceRate,
    };
  }));


  const devices = await AuthorizedDevices.getByUserId(userId); 
  const devicesData = devices.map(device => ({
    id: device.id,
    name: device.uuid,
    type: device.type,
    lastUsed: device.updatedAt,
    status: device.status,
    location: '',
  }));


  const courseIds = courseRows.map(({ course }) => course.code);
  const recentSessions = await db.select({
    id: lectureSessions.id,
    course: lectureSessions.courseCode,
    date: lectureSessions.startedAt,
    time: lectureSessions.startedAt,
    attendance: sql`0`,
    rate: sql`0`
  }).from(lectureSessions)
    .where(inArray(lectureSessions.courseCode, courseIds))
    .orderBy(desc(lectureSessions.startedAt))
    .limit(5);


  const response = {
    id: lecturerId,
    name: user.username,
    department: '',
    email: '',
    phone: '',
    joinDate: user.createdAt,
    profileImage: '/default-profile.png',
    courses: coursesData,
    devices: devicesData,
    recentSessions,
  };

  return NextResponse.json(response);
}

export async function PATCH(request: Request) {
  try {
    const userSession = await getCurrentUserRequired();
    const lecturerId = userSession.lecturerId;
    const { name } = await request.json();

    if (!lecturerId) {
      return NextResponse.json({ error: 'No Lecturer Assigned' }, { status: 404 });
    }

    const lecturer = await Lecturers.getById(lecturerId);
    if (!lecturer) {
      return NextResponse.json({ error: 'Lecturer not found' }, { status: 404 });
    }

    await Users.update(userSession.id, {
      username: name
    });

    await Activities.create({
      category: "User Management",
      action: "Profile updated",
      affectedItem: lecturerId?.toString(),
      details: `Lecturer ${lecturerId} profile updated.`
    });

    return NextResponse.json({ message: 'Profile updated successfully' });
  } catch (error) {
    console.error('Error updating profile:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
