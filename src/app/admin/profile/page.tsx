import { db } from '@/data/db'; 
import { users, courses, courseAssignments, lectureSessions, authorizedDevices, studentEnrollments } from '@/data/db/schema';
import LecturerProfileClient from './LecturerProfileClient';
import { desc, inArray, eq } from 'drizzle-orm'; 
import { getCurrentUser } from '@/lib/auth';
import { Lecturers } from '@/data/models/lecturers';
import { AuthorizedDevices } from '@/data/models/authorized-devices';
import { logger } from '@/lib/logger';

export default async function LecturerProfilePage() {
  const userSession = await getCurrentUser();
  if (!userSession || !userSession.lecturerId) {
    return <div>Unauthorized</div>;
  } 
  const lecturerId = userSession.lecturerId;

  
  const lecturer = await Lecturers.getById(lecturerId);
  
  if (!lecturer) {
    return <div>Lecturer not found</div>;
  }

  const myCourses = await db.select({ course: courses, session: lectureSessions, enrollment: studentEnrollments })
    .from(courses)
    .innerJoin(courseAssignments, eq(courseAssignments.courseCode, courses.code))
    .leftJoin(lectureSessions, eq(lectureSessions.courseCode, courses.code))
    .leftJoin(studentEnrollments, eq(studentEnrollments.courseCode, courses.code))
    .where(eq(courseAssignments.assigneeId, lecturerId));

  
  const coursesData = await Promise.all(myCourses.map(async ({ course, session, enrollment }) => {
    logger.debug('Loaded lecturer course record', { courseCode: course.code, hasSession: !!session, hasEnrollment: !!enrollment });
    const enrollments = await db.select().from(studentEnrollments).where(eq(studentEnrollments.courseCode, course.code));
    const students = enrollments.length;
    const sessions = await db.select().from(lectureSessions).orderBy(desc(lectureSessions.startedAt)).where(eq(lectureSessions.courseCode, course.code));
    const attendanceRate = 0; 
    let nextSession;
    if (sessions.length > 0 && sessions[0].startedAt) {
        nextSession = new Date(sessions[0].startedAt);
        nextSession.setDate(nextSession.getDate() + 7);
    }
    const recentSessionsData = sessions.map(s => ({
      id: s.id.toString(),
      course: course.name,
      date: s.startedAt?.toDateString() || '',
      time: s.startedAt?.toTimeString() || '',
      attendance: '0%', 
      rate: 0, 
      sessionDatetime: s.startedAt?.toISOString() || '',
      attendees: 0, 
      totalStudents: students,
    }));
    return {
      id: course.code,
      name: course.name,
      title: course.name,
      students,
      semester: course.semester,
      description: course.desc,
      credits: course.unit,
      devices: 0, 
      lastAttendance: sessions[0]?.startedAt?.toDateString() || '', 
      nextSession: nextSession?.toDateString() || '',
      recentSessions: recentSessionsData, 
      status: course.status,
      attendanceRate,
    };
  }));
  
  const devices = await AuthorizedDevices.getByUserId(lecturerId);
  
  const courseIds = myCourses.map(c => c.course.code);
  const recentSessionsRaw = courseIds.length > 0 
    ? await db.select().from(lectureSessions).where(inArray(lectureSessions.courseCode, courseIds)).orderBy(desc(lectureSessions.startedAt)).limit(5)
    : [];
  const recentSessions = recentSessionsRaw.map(s => ({
    id: s.id,
    course: myCourses.find(c => c.course.code === s.courseCode)?.course.name || '',
    date: s.startedAt?.toDateString() || '',
    time: s.startedAt?.toTimeString() || '',
    attendance: '0%', 
    rate: 0, 
    sessionDatetime: s.startedAt ? s.startedAt : new Date(),
    attendees: 0, 
    totalStudents: 0, 
  }));

  
  const lecturerProfile = {
    id: lecturer.id,
    name: lecturer.username || '',
    title: '',
    department: '', 
    email: '', 
    phone: '', 
    joinDate: lecturer.createdAt ? lecturer.createdAt.toLocaleDateString() : '',
    profileImage: '',
    courses: coursesData,
    devices: devices.length,
    recentSessions,
  };

  return <LecturerProfileClient initialLecturer={lecturerProfile} />;
}
