import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronRight, Users, ShieldAlert } from "lucide-react";
import { eq, inArray } from "drizzle-orm";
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
import {
  SectionHeader,
  StatusBadge,
  EmptyState,
  AvatarMonogram,
} from "@/components/CivicPrimitives";

export const dynamic = "force-dynamic";

export default async function CourseStudentsPage({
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
        description="Please sign in to view enrolled students."
        action={
          <Link href="/login" className="btn-primary min-h-[44px]">
            Sign in
          </Link>
        }
      />
    );
  }

  const courseCode = decodeURIComponent((await params).courseId);
  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.code, courseCode))
    .limit(1);

  if (!course) {
    return (
      <EmptyState
        icon={<Users />}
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

  const isAdmin = user.roleId === UserRole.ADMIN;
  if (!isAdmin) {
    const assignments = await db
      .select({ assigneeId: courseAssignments.assigneeId })
      .from(courseAssignments)
      .where(eq(courseAssignments.courseCode, course.code));
    const isAssigned = assignments.some(
      (a) => a.assigneeId === (user.lecturerId ?? user.id)
    );
    if (!isAssigned) {
      return (
        <EmptyState
          icon={<ShieldAlert />}
          title="Access Restricted"
          description="You are not currently assigned to view the roster for this course."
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
      .select({ id: lectureSessions.id })
      .from(lectureSessions)
      .where(eq(lectureSessions.courseCode, course.code)),
  ]);

  const sessionIds = sessionRows.map((s) => s.id);
  const recordRows =
    sessionIds.length > 0
      ? await db
          .select()
          .from(attendanceRecords)
          .where(inArray(attendanceRecords.sessionId, sessionIds))
      : [];

  const presentByStudent = new Map<number, number>();
  for (const r of recordRows) {
    if (r.studentId != null && r.record === 1) {
      presentByStudent.set(
        r.studentId,
        (presentByStudent.get(r.studentId) ?? 0) + 1
      );
    }
  }

  const totalSessions = sessionRows.length;
  const rows = enrollmentRows
    .map((st) => {
      const attended = presentByStudent.get(st.studentId) ?? 0;
      const pct = totalSessions > 0 ? Math.round((attended / totalSessions) * 100) : 0;
      return { ...st, attended, pct };
    })
    .sort((a, b) => a.matricNo.localeCompare(b.matricNo));

  const encodedCode = encodeURIComponent(course.code);

  const renderRate = (pct: number) => {
    if (totalSessions === 0) return <StatusBadge status="inactive" label="No data" size="sm" />;
    if (pct >= 75) return <StatusBadge status="present" label={`${pct}%`} size="sm" />;
    if (pct >= 50) return <StatusBadge status="late" label={`${pct}%`} size="sm" />;
    return <StatusBadge status="absent" label={`${pct}%`} size="sm" />;
  };

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link href="/admin/courses" className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" />
          Courses
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href={`/admin/courses/${encodedCode}`} className="font-mono-tabular inline-flex items-center min-h-[44px] sm:min-h-[36px] hover:text-primary">
          {course.code}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-foreground font-medium">Students</span>
      </nav>

      <SectionHeader
        headingLevel="h1"
        eyebrow={`${course.code} · Enrolled Roster`}
        title={course.name}
        subtitle={`${rows.length} enrolled students across ${totalSessions} recorded sessions.`}
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={<Users />}
          title="No students enrolled"
          description="Students enrolled in this course will be listed here."
        />
      ) : (
        <div className="ledger-surface overflow-hidden">
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  <th scope="col" className="py-3 px-4 text-left">Student</th>
                  <th scope="col" className="py-3 px-4 text-left">Matric No</th>
                  <th scope="col" className="py-3 px-4 text-center">Attended</th>
                  <th scope="col" className="py-3 px-4 text-center">Attendance Rate</th>
                  <th scope="col" className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((st) => (
                  <tr key={st.studentId} className="hover:bg-surface-muted/40 ledger-motion">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <AvatarMonogram name={st.username} size="sm" tone="neutral" />
                        <span className="font-medium text-foreground">{st.username}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                      {st.matricNo}
                    </td>
                    <td className="py-3 px-4 text-center font-mono-tabular text-muted-foreground">
                      {st.attended} / {totalSessions}
                    </td>
                    <td className="py-3 px-4 text-center">{renderRate(st.pct)}</td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/admin/courses/${encodedCode}/students/${st.studentId}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        View
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="sm:hidden divide-y divide-border">
            {rows.map((st) => (
              <div key={st.studentId} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarMonogram name={st.username} size="sm" tone="neutral" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-foreground truncate">{st.username}</div>
                    <div className="font-mono-tabular text-xs text-muted-foreground">
                      {st.matricNo} · {st.attended}/{totalSessions}
                    </div>
                  </div>
                </div>
                <Link
                  href={`/admin/courses/${encodedCode}/students/${st.studentId}`}
                  className="shrink-0 min-h-[44px] inline-flex items-center px-1"
                >
                  {renderRate(st.pct)}
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
