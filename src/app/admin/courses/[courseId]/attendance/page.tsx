import Link from "next/link";
import { ArrowLeft, BookOpen, ShieldAlert } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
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
  AttendanceEnrolledStudent,
  AttendanceSessionPayload,
} from "./AttendanceClient";

export const dynamic = "force-dynamic";

export default async function AttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ sessionId?: string }>;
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
  const { sessionId: requestedSessionIdRaw } = await searchParams;
  const requestedSessionId = requestedSessionIdRaw
    ? Number(requestedSessionIdRaw)
    : null;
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

  const [enrollmentRows, allSessions, userDevices] = await Promise.all([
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
      .orderBy(desc(lectureSessions.startedAt)),
    AuthorizedDevices.getByUserId(user.id),
  ]);

  const sortedEnrollments: AttendanceEnrolledStudent[] = [...enrollmentRows].sort(
    (a, b) => a.matricNo.localeCompare(b.matricNo)
  );

  const sessionIds = allSessions.map((s) => s.id);
  const allRecordRows =
    sessionIds.length > 0
      ? await db
          .select()
          .from(attendanceRecords)
          .where(inArray(attendanceRecords.sessionId, sessionIds))
      : [];

  const recordsBySession = new Map<
    number,
    Map<number, (typeof allRecordRows)[number]>
  >();
  for (const r of allRecordRows) {
    if (r.sessionId == null || r.studentId == null) continue;
    let studentMap = recordsBySession.get(r.sessionId);
    if (!studentMap) {
      studentMap = new Map();
      recordsBySession.set(r.sessionId, studentMap);
    }
    studentMap.set(r.studentId, r);
  }

  const nowMs = Date.now();
  const initialSessions: AttendanceSessionPayload[] = allSessions.map((s) => {
    const started = s.startedAt ?? s.createdAt ?? new Date();
    const open = isSessionOpen(s, nowMs);
    const recordByStudent = recordsBySession.get(s.id);

    return {
      id: s.id,
      courseCode: course.code,
      startedAt: started.toISOString(),
      endedAt: s.endedAt ? s.endedAt.toISOString() : null,
      duration: s.duration,
      status: open ? "open" : "closed",
      records: sortedEnrollments.map((st) => {
        const rec = recordByStudent?.get(st.studentId);
        return {
          recordId: rec?.id ?? null,
          studentId: st.studentId,
          username: st.username,
          matricNo: st.matricNo,
          attendanceRecord: rec ? rec.record : null,
          recordedAt: rec?.recordedAt ? rec.recordedAt.toISOString() : null,
        };
      }),
    };
  });

  const initialSelectedSessionId =
    requestedSessionId &&
    initialSessions.some((s) => s.id === requestedSessionId)
      ? requestedSessionId
      : (initialSessions[0]?.id ?? null);

  const hasActiveDevice = userDevices.some(isActiveDevice); 

  return (
    <AttendanceClient
      course={{
        code: course.code,
        name: course.name,
        description: course.desc,
        unit: course.unit,
        semester: course.semester,
        enrolledCount: sortedEnrollments.length,
      }}
      enrolledStudents={sortedEnrollments}
      initialSessions={initialSessions}
      initialSelectedSessionId={initialSelectedSessionId}
      hasActiveDevice={hasActiveDevice}
    />
  );
}
