import Link from "next/link";
import { BookOpen, ShieldAlert, ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { Courses } from "@/data/models/courses";
import {
  getAttendanceRecordsBySessionIds,
  getCourseEnrolledStudents,
  getCourseLecturers,
  getCourseSessionsDesc,
} from "@/data/queries/course";
import { EmptyState } from "@/components/CivicPrimitives";
import CourseDetailClient, {
  CourseDetailPayload,
  CourseStudentRow,
} from "./CourseDetailClient";

export default async function CourseManagementPage({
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
        description="Please sign in to view this course workspace."
        action={
          <Link href="/login" className="btn-primary min-h-[44px]">
            Sign in
          </Link>
        }
      />
    );
  }

  const rawCourseId = (await params).courseId;
  const courseCode = decodeURIComponent(rawCourseId);
  const isAdmin = user.roleId === UserRole.ADMIN;

  const course = await Courses.getByCode(courseCode);

  if (!course) {
    return (
      <EmptyState
        icon={<BookOpen />}
        title="Course Not Found"
        description={`No course with code "${courseCode}" exists in the campus registry.`}
        action={
          <Link href="/admin/courses" className="btn-secondary min-h-[44px]">
            <ArrowLeft className="h-4 w-4" />
            Back to Courses
          </Link>
        }
      />
    );
  }

  // Scope check: Admin can view any course; Lecturer must be assigned
  const assignmentRows = await getCourseLecturers(course.code);

  if (!isAdmin) {
    const lecturerAssigneeId = user.lecturerId ?? user.id;
    const isAssigned = assignmentRows.some(
      (a) => a.assigneeId === lecturerAssigneeId
    );
    if (!isAssigned) {
      return (
        <EmptyState
          icon={<ShieldAlert />}
          title="Access Restricted"
          description="You are not currently assigned as an instructor for this course."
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

  const [enrollmentRows, sessionRows] = await Promise.all([
    getCourseEnrolledStudents(course.code),
    getCourseSessionsDesc(course.code),
  ]);

  const sessionIds = sessionRows.map((s) => s.id);
  const recordRows = await getAttendanceRecordsBySessionIds(sessionIds);

  const totalStudents = enrollmentRows.length;
  const attendeesBySession = new Map<number, number>();
  const studentPresentMap = new Map<number, number>();
  let totalPresent = 0;
  let totalRecords = 0;

  for (const r of recordRows) {
    if (r.sessionId == null || r.studentId == null) continue;
    totalRecords += 1;
    if (r.record === 1) {
      totalPresent += 1;
      attendeesBySession.set(
        r.sessionId,
        (attendeesBySession.get(r.sessionId) ?? 0) + 1
      );
      studentPresentMap.set(
        r.studentId,
        (studentPresentMap.get(r.studentId) ?? 0) + 1
      );
    }
  }

  const recentSessions = sessionRows.map((s) => {
    const dt = s.startedAt ?? s.createdAt ?? new Date();
    const attendees = attendeesBySession.get(s.id) ?? 0;
    const rate = totalStudents > 0 ? attendees / totalStudents : 0;
    return {
      id: s.id,
      date: dt.toISOString(),
      attendees,
      totalStudents,
      rate,
      sessionDatetime: dt,
    };
  });

  const lastSessionDate = sessionRows[0]?.startedAt ?? sessionRows[0]?.createdAt ?? null;
  const nextSessionDate = lastSessionDate
    ? new Date(lastSessionDate.getTime() + 7 * 24 * 60 * 60 * 1000)
    : null;

  const attendanceRate = totalRecords > 0 ? totalPresent / totalRecords : 0;

  const studentStats: CourseStudentRow[] = enrollmentRows
    .map((st) => {
      const attendedCount = studentPresentMap.get(st.studentId) ?? 0;
      const sRate = sessionRows.length > 0 ? attendedCount / sessionRows.length : 0;
      return {
        studentId: st.studentId,
        username: st.username,
        matricNo: st.matricNo,
        attendedCount,
        totalSessions: sessionRows.length,
        attendanceRate: sRate,
      };
    })
    .sort((a, b) => a.matricNo.localeCompare(b.matricNo));

  const lecturerNames = assignmentRows
    .map((a) => a.username)
    .filter((n): n is string => Boolean(n));

  const payload: CourseDetailPayload = {
    id: 0,
    courseName: course.name,
    courseCode: course.code,
    courseDesc: course.desc,
    courseUnit: course.unit,
    semester: course.semester,
    status: course.status,
    createdAt: course.createdAt ?? new Date(),
    updatedAt: course.updatedAt ?? new Date(),
    students: enrollmentRows.map((s) => ({
      studentId: s.studentId,
      username: s.username,
      matricNo: s.matricNo,
    })),
    attendanceRate,
    recentSessions,
    lastAttendance: lastSessionDate
      ? lastSessionDate.toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : "",
    nextSession: nextSessionDate
      ? nextSessionDate.toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : "",
    lecturerName: lecturerNames.length > 0 ? lecturerNames.join(", ") : "Unassigned",
    studentStats,
    isAdmin,
  };

  return <CourseDetailClient course={payload} />;
}
