import { db } from "@/data/db";
import {
  courses,
  studentEnrollments,
} from "@/data/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { Courses } from "@/data/models/courses";
import { Activities } from "@/data/models/activities";
import { LectureSessions } from "@/data/models/lecture-sessions";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import {
  createApiHandler,
  apiSuccess,
  BadRequestError,
  NotFoundError,
} from "@/lib/api/handler";
import { AttendanceRecords } from "@/data/models/attendace-records";
import { AttendanceRooms } from "@/data/models/attendance-rooms";

export const POST = createApiHandler(async (req) => {
  const user = await getCurrentUser();
  if(!user){
    throw new UnauthorizedError("Unauthorized");
  }
  const userId = user.id;

  const { courseId } = await req.json();
  if (!courseId) {
    throw new BadRequestError("Missing courseId");
  }

  const course = await Courses.getByCode(courseId);
  if (!course) {
    throw new NotFoundError("Course not found");
  }

  const newSession = await LectureSessions.create({
    courseCode: course.code,
    duration: 2,
    status: 'Pending',
    startedAt: new Date(),
  });

  await Activities.create({
    category: "Course Management",
    action: "Created new lecture session",
    affectedItem: courseId,
    details: `Session ${newSession.id} created for course ${courseId}`,
  });

  const students = await db
    .select()
    .from(studentEnrollments)
    .innerJoin(courses, eq(courses.code, studentEnrollments.courseCode))
    .where(eq(courses.code, courseId));

  const attendRecords = students.map((student) => ({
    sessionId: newSession.id,
    studentId: student.student_enrollments.studentId,
    record: 0,
  }));

  if (attendRecords.length > 0) {
    await AttendanceRecords.create(attendRecords);
  }

  const devices = await AuthorizedDevices.getByUserId(userId);
  const attendRooms = devices.map((device) => ({
    sessionId: newSession.id,
    deviceUUID: device.uuid
  }));

  if (attendRooms.length > 0) {
    await AttendanceRooms.create(attendRooms);
  }

  return apiSuccess(
    {
      sessionId: newSession.id,
      sessionStartedAt: newSession.startedAt,
      courseCode: newSession.courseCode,
    },
    { status: 201 }
  );
});
