import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/data/db";
import {
  attendanceRecords,
  courses,
  lectureSessions,
  studentEnrollments,
  students,
  users,
} from "@/data/db/schema";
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

export const dynamic = "force-dynamic";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const decodedCode = decodeURIComponent(courseId);
  const user = await getCurrentUser();
  const studentId = user?.studentId;

  const [courseRow] = await db
    .select()
    .from(courses)
    .where(eq(courses.code, decodedCode))
    .limit(1);

  if (!courseRow) {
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
    db
      .select({
        id: students.id,
        matricNo: students.matricNo,
        username: users.username,
      })
      .from(studentEnrollments)
      .innerJoin(students, eq(studentEnrollments.studentId, students.id))
      .innerJoin(users, eq(students.userId, users.id))
      .where(eq(studentEnrollments.courseCode, courseRow.code))
      .orderBy(students.matricNo),
    db
      .select()
      .from(lectureSessions)
      .where(eq(lectureSessions.courseCode, courseRow.code))
      .orderBy(desc(lectureSessions.startedAt)),
    studentId
      ? db
          .select({
            id: attendanceRecords.id,
            sessionId: attendanceRecords.sessionId,
            record: attendanceRecords.record,
            recordedAt: attendanceRecords.recordedAt,
            startedAt: lectureSessions.startedAt,
            duration: lectureSessions.duration,
          })
          .from(attendanceRecords)
          .innerJoin(
            lectureSessions,
            eq(attendanceRecords.sessionId, lectureSessions.id)
          )
          .where(
            and(
              eq(attendanceRecords.studentId, studentId),
              eq(lectureSessions.courseCode, courseRow.code)
            )
          )
          .orderBy(desc(lectureSessions.startedAt))
      : Promise.resolve([]),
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
    courseCode: courseRow.code,
    courseName: courseRow.name,
    courseDesc: courseRow.desc,
    courseUnit: courseRow.unit,
    semesterLabel: formatSemester(courseRow.semester),
    status: courseRow.status,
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
