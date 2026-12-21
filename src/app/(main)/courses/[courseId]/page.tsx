import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { EmptyState, SectionHeader } from "@/components/CivicPrimitives";
import {
  deriveSessionStatus,
  formatDuration,
  formatLedgerDate,
  formatLedgerTime,
  formatSemester,
} from "../../_lib/format";
import CourseDetailClient from "./CourseDetailClient";
import type { StudentCourseOverview } from "./tabs/OverviewTab";
import type { StudentAttendanceRecordItem } from "./tabs/AttendanceRecordsTab";
import type { EnrolledStudentItem } from "./tabs/StudentsTab";
import type { CourseSessionTabItem } from "./tabs/SessionsTab";
import { Courses } from "@/data/models/courses";
import { Students } from "@/data/models/students";
import { LectureSessions } from "@/data/models/lecture-sessions";
import { getClassRoster } from "@/data/queries";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const decodedCode = decodeURIComponent(courseId);
  const user = await getCurrentUser();
  const studentId = user?.studentId;
  const course = await  Courses.getByCode(decodedCode);

  if (!user || !studentId) {
    return (
      <div className="space-y-6">
        <SectionHeader
          eyebrow="Courses"
          title="Student Access Required"
          headingLevel="h1"
          bordered
        />
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No student record linked"
          description="Your account is missing an active student profile. Please sign in with a student account or contact your department administrator."
          action={
            <Link
              href="/courses"
              className="btn-secondary inline-flex min-h-[44px] items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Courses</span>
            </Link>
          }
        />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="space-y-6">
        <SectionHeader
          eyebrow="Courses"
          title="Course Not Found"
          headingLevel="h1"
          bordered
        />
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={`No course found for "${decodedCode}"`}
          description="The course may have been removed or the code may be incorrect."
          action={
            <Link
              href="/courses"
              className="btn-secondary inline-flex min-h-[44px] items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Courses</span>
            </Link>
          }
        />
      </div>
    );
  }

  const [rosterRows, sessionRows, myRecordRows] = await Promise.all([
      getClassRoster(course.code),
      LectureSessions.getByCourseId(course.code),
      Students.getAttendanceRecordsByCourse(studentId, course.code)
  ]);

  const nowMs = Date.now();
  const recordBySession = new Map<number, "present" | "absent">();
  for (const r of myRecordRows) {
    if (r.sessionId !== null) {
      recordBySession.set(r.sessionId, r.record === 1 ? "present" : "absent");
    }
  }

  const sessions: CourseSessionTabItem[] = sessionRows.map((s) => ({
    id: s.id,
    dateLabel: formatLedgerDate(s.startedAt),
    timeLabel: s.startedAt ? `${formatLedgerTime(s.startedAt)} UTC` : "TBA",
    durationLabel: formatDuration(s.duration),
    status: deriveSessionStatus(
      s.startedAt,
      s.endedAt,
      s.duration,
      s.status,
      nowMs
    ),
    myRecord: recordBySession.get(s.id) ?? null,
  }));

  const liveSession = sessions.find((s) => s.status === "live");
  const nextScheduled = [...sessions]
    .reverse()
    .find((s) => s.status === "scheduled");

  const attendanceList: StudentAttendanceRecordItem[] = myRecordRows.map(
    (r) => ({
      id: r.id,
      sessionId: r.sessionId,
      dateLabel: formatLedgerDate(r.startedAt ?? r.recordedAt),
      timeLabel: r.startedAt
        ? `${formatLedgerTime(r.startedAt)} UTC`
        : formatLedgerTime(r.recordedAt),
      durationLabel: formatDuration(r.duration),
      status: r.record === 1 ? "present" : "absent",
    })
  );

  const enrolledStudents: EnrolledStudentItem[] = rosterRows.map((r) => ({
    id: r.id,
    name: r.username,
    matricNo: r.matricNo,
  }));

  const attended = myRecordRows.filter((r) => r.record === 1).length;
  const totalRecords = myRecordRows.length;
  const attendancePercent =
    totalRecords > 0 ? Math.round((attended / totalRecords) * 100) : 0;

  const overview: StudentCourseOverview = {
    courseCode: course.code,
    courseName: course.name,
    courseDesc: course.desc,
    courseUnit: course.unit,
    semesterLabel: formatSemester(course.semester),
    status: course.status,
    students: enrolledStudents.length,
    attended,
    totalRecords,
    attendancePercent,
    lastSessionLabel: sessions[0]?.dateLabel ?? "None yet",
    nextSessionLabel: nextScheduled?.dateLabel ?? "None scheduled",
  };

  return (
    <CourseDetailClient
      course={overview}
      attendanceRecords={attendanceList}
      sessions={sessions}
      students={enrolledStudents}
      liveSessionId={liveSession?.id ?? null}
    />
  );
}
