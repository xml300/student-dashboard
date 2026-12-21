import Link from "next/link";
import { ArrowLeft, BookOpen, ShieldAlert } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { db } from "@/data/db";
import {
  courses,
  courseAssignments,
  students,
  users,
  studentEnrollments,
  lectureSessions,
  attendanceRecords,
} from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import { isActiveDevice, isSessionOpen } from "@/lib/sessions";
import { EmptyState } from "@/components/CivicPrimitives";
import AttendanceClient, {
  AttendanceSessionPayload,
} from "./AttendanceClient";

export const dynamic = "force-dynamic";

export default async function AttendancePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Authentication Required"
        description="Please sign in to take or audit attendance."
        action={
          <Link href="/login" className="btn-primary min-h-[44px]">
            Sign in
          </Link>
        }
      />
    );
  }

  const courseCode = decodeURIComponent((await params).courseId);
  const isAdmin = user.roleId === UserRole.ADMIN;

  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.code, courseCode))
    .limit(1);

  if (!course) {
    return (
      <EmptyState
        icon={<BookOpen />}
        title="Course Not Found"
        description={`No course with code "${courseCode}" was found.`}
        action={
          <Link href="/admin/courses" className="btn-secondary min-h-[44px]">
            <ArrowLeft className="h-4 w-4" />
            Back to Courses
          </Link>
        }
      />
    );
  }

  if (!isAdmin) {
    const assignments = await db
      .select({ assigneeId: courseAssignments.assigneeId })
      .from(courseAssignments)
      .where(eq(courseAssignments.courseCode, course.code));
    const allowed = assignments.some(
      (a) => a.assigneeId === (user.lecturerId ?? user.id)
    );
    if (!allowed) {
      return (
        <EmptyState
          icon={<ShieldAlert />}
          title="Access Restricted"
          description="You are not assigned to manage attendance for this course."
          action={
            <Link href="/admin/courses" className="btn-secondary min-h-[44px]">
              <ArrowLeft className="h-4 w-4" />
              Back to My Courses
            </Link>
          }
        />
      );
    }
  }

  const [enrollmentRows, latestSessions, userDevices] = await Promise.all([
    db
      .select({
        studentId: students.id,
        matricNo: students.matricNo,
        username: users.username,
      })
      .from(studentEnrollments)
      .innerJoin(students, eq(studentEnrollments.studentId, students.id))
      .innerJoin(users, eq(students.userId, users.id))
      .where(eq(studentEnrollments.courseCode, course.code)),
    db
      .select()
      .from(lectureSessions)
      .where(eq(lectureSessions.courseCode, course.code))
      .orderBy(desc(lectureSessions.startedAt))
      .limit(1),
    AuthorizedDevices.getByUserId(user.id),
  ]);

  const hasActiveDevice = userDevices.some(isActiveDevice);
  const latestSession = latestSessions[0] ?? null;
  let initialSession: AttendanceSessionPayload | null = null;
  let isRecentSession = false;

  if (latestSession) {
    const started = latestSession.startedAt ?? latestSession.createdAt ?? new Date();
    isRecentSession = isSessionOpen(latestSession);

    const recordRows = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.sessionId, latestSession.id));

    const recordByStudent = new Map<number, (typeof recordRows)[number]>();
    for (const r of recordRows) {
      if (r.studentId != null) recordByStudent.set(r.studentId, r);
    }

    initialSession = {
      id: latestSession.id,
      courseCode: course.code,
      startedAt: started.toISOString(),
      endedAt: latestSession.endedAt ? latestSession.endedAt.toISOString() : null,
      duration: latestSession.duration,
      status: isRecentSession ? "open" : "closed",
      records: enrollmentRows
        .map((st) => {
          const rec = recordByStudent.get(st.studentId);
          return {
            recordId: rec?.id ?? null,
            studentId: st.studentId,
            username: st.username,
            matricNo: st.matricNo,
            attendanceRecord: rec ? rec.record : null,
            recordedAt: rec?.recordedAt ? rec.recordedAt.toISOString() : null,
          };
        })
        .sort((a, b) => a.matricNo.localeCompare(b.matricNo)),
    };
  }

  return (
    <AttendanceClient
      course={{
        code: course.code,
        name: course.name,
        description: course.desc,
        unit: course.unit,
        semester: course.semester,
        enrolledCount: enrollmentRows.length,
      }}
      initialSession={initialSession}
      isRecentSession={isRecentSession}
      hasActiveDevice={hasActiveDevice}
    />
  );
}
