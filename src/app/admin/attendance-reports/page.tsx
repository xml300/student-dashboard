import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/data/db";
import {
  courses,
  courseAssignments,
  lectureSessions,
  studentEnrollments,
  students,
  users,
  attendanceRecords,
} from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { SectionHeader, EmptyState } from "@/components/CivicPrimitives";
import LecturerReportContainer, {
  AttendanceData,
  Summary,
} from "@/components/admin/reports/lecturer/LecturerReportContainer";
import type { Course } from "@/types/data";

export const dynamic = "force-dynamic";

export default async function AttendanceReportsPage({
  searchParams,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Authentication Required"
        description="Please sign in to access attendance reports."
        action={
          <Link href="/login" className="btn-primary min-h-[44px]">
            Sign in
          </Link>
        }
      />
    );
  }

  const resolvedParams = (await searchParams) ?? {};
  const requestedCourseId =
    typeof resolvedParams.courseId === "string"
      ? decodeURIComponent(resolvedParams.courseId)
      : undefined;

  const isAdmin = user.roleId === UserRole.ADMIN;
  const lecturerAssigneeId = user.lecturerId ?? user.id;

  const courseRows = isAdmin
    ? await db.select().from(courses)
    : await db
        .select({
          code: courses.code,
          name: courses.name,
          desc: courses.desc,
          unit: courses.unit,
          semester: courses.semester,
          status: courses.status,
          createdAt: courses.createdAt,
          updatedAt: courses.updatedAt,
        })
        .from(courses)
        .innerJoin(courseAssignments, eq(courseAssignments.courseCode, courses.code))
        .where(eq(courseAssignments.assigneeId, lecturerAssigneeId));

  const formattedCourses: Course[] = courseRows
    .map((c) => ({
      id: c.code,
      title: c.code,
      name: c.name,
      description: c.desc,
      credits: c.unit,
      semester: c.semester,
      status: c.status,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const selectedCourseCode =
    requestedCourseId && formattedCourses.some((c) => c.id === requestedCourseId)
      ? requestedCourseId
      : formattedCourses[0]?.id;

  let initialRecords: AttendanceData[] = [];
  let initialSummary: Summary = {
    id: 0,
    totalStudents: 0,
    totalSessions: 0,
    avgAttendance: 0,
    totalAbsences: 0,
  };

  if (selectedCourseCode) {
    const [enrollmentRows, sessionRows] = await Promise.all([
      db
        .select({
          studentId: students.id,
          matricNo: students.matricNo,
          username: users.username,
        })
        .from(studentEnrollments)
        .innerJoin(students, eq(studentEnrollments.studentId, students.id))
        .innerJoin(users, eq(students.userId, users.id))
        .where(eq(studentEnrollments.courseCode, selectedCourseCode)),
      db
        .select()
        .from(lectureSessions)
        .where(eq(lectureSessions.courseCode, selectedCourseCode))
        .orderBy(desc(lectureSessions.startedAt)),
    ]);

    const sessionIds = sessionRows.map((s) => s.id);
    const recordRows =
      sessionIds.length > 0
        ? await db
            .select()
            .from(attendanceRecords)
            .where(inArray(attendanceRecords.sessionId, sessionIds))
        : [];

    const recordMap = new Map<string, (typeof recordRows)[number]>();
    for (const r of recordRows) {
      if (r.sessionId != null && r.studentId != null) {
        recordMap.set(`${r.sessionId}:${r.studentId}`, r);
      }
    }

    let presentCount = 0;
    let absenceCount = 0;
    const records: AttendanceData[] = [];

    for (const s of sessionRows) {
      const sDate = s.startedAt ?? s.createdAt ?? new Date();
      const dateIso = sDate.toISOString();
      for (const st of enrollmentRows) {
        const rec = recordMap.get(`${s.id}:${st.studentId}`);
        let status = "Absent (Unexcused)";
        if (rec?.record === 1) {
          status = "Present";
          presentCount += 1;
        } else if (rec && rec.record == null) {
          status = "Absent (Excused)";
          absenceCount += 1;
        } else {
          absenceCount += 1;
        }

        records.push({
          date: dateIso,
          studentName: st.username,
          studentId: st.studentId,
          matricNo: st.matricNo,
          status,
          scheduledTime: dateIso,
          checkInTime: rec?.recordedAt ? rec.recordedAt.toISOString() : "",
          notes: rec?.record === 1 ? "Verified" : rec ? "Manual entry" : "No check-in",
        });
      }
    }

    const totalPossible = sessionRows.length * enrollmentRows.length;
    initialRecords = records;
    initialSummary = {
      id: 0,
      totalStudents: enrollmentRows.length,
      totalSessions: sessionRows.length,
      avgAttendance:
        totalPossible > 0 ? Math.round((presentCount / totalPossible) * 100) : 0,
      totalAbsences: absenceCount,
    };
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow={isAdmin ? "Campus Admin · Institutional Analytics" : "Staff Portal · Course Reports"}
        folio={isAdmin ? "TERM 2026 · REPORTS" : "TERM 2026 · FACULTY"}
        title={isAdmin ? "Campus Attendance Reports" : "Course Attendance Reports"}
        subtitle={
          isAdmin
            ? "Filter, visualize, and export attendance records across every university department and course."
            : "Filter, visualize, and export attendance records across your assigned courses."
        }
      />

      <LecturerReportContainer
        courses={formattedCourses}
        selectedCourseId={selectedCourseCode}
        initialRecords={initialRecords}
        initialSummary={initialSummary}
        isAdmin={isAdmin}
      />
    </div>
  );
}
