import React from "react";
import Link from "next/link";
import { ArrowLeft, CalendarClock, ChevronRight, Plus, ShieldAlert } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/data/db";
import {
  courses,
  courseAssignments,
  lectureSessions,
  studentEnrollments,
  attendanceRecords,
} from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { SectionHeader, StatusBadge, EmptyState } from "@/components/CivicPrimitives";

export const dynamic = "force-dynamic";

export default async function CourseSessionsPage({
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
        description="Please sign in to inspect course sessions."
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
        icon={<CalendarClock />}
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
          description="You are not currently assigned to view sessions for this course."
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

  const [sessionRows, enrollmentRows] = await Promise.all([
    db
      .select()
      .from(lectureSessions)
      .where(eq(lectureSessions.courseCode, course.code))
      .orderBy(desc(lectureSessions.startedAt)),
    db
      .select({ studentId: studentEnrollments.studentId })
      .from(studentEnrollments)
      .where(eq(studentEnrollments.courseCode, course.code)),
  ]);

  const sessionIds = sessionRows.map((s) => s.id);
  const recordRows =
    sessionIds.length > 0
      ? await db
          .select()
          .from(attendanceRecords)
          .where(inArray(attendanceRecords.sessionId, sessionIds))
      : [];

  const totalStudents = enrollmentRows.length;
  const presentBySession = new Map<number, number>();
  for (const r of recordRows) {
    if (r.sessionId != null && r.record === 1) {
      presentBySession.set(
        r.sessionId,
        (presentBySession.get(r.sessionId) ?? 0) + 1
      );
    }
  }

  const encodedCode = encodeURIComponent(course.code);
  const formatter = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const getRateBadge = (rate: number) => {
    const pct = Math.round(rate * 100);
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
        <span className="text-foreground font-medium">Sessions</span>
      </nav>

      <SectionHeader
        headingLevel="h1"
        eyebrow={`${course.code} · Session History`}
        title={course.name}
        subtitle="Audit all recorded lecture sessions and turnout percentages."
        actions={
          <Link href={`/admin/courses/${encodedCode}/attendance`} className="btn-primary min-h-[44px]">
            <Plus className="h-4 w-4" />
            {isAdmin ? "Audit Attendance Roll" : "Take Attendance"}
          </Link>
        }
      />

      {sessionRows.length === 0 ? (
        <EmptyState
          icon={<CalendarClock />}
          title="No sessions recorded"
          description="Start a lecture session to record attendance for this course."
        />
      ) : (
        <div className="ledger-surface overflow-hidden">
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  <th scope="col" className="py-3 px-4 text-left">Session</th>
                  <th scope="col" className="py-3 px-4 text-left">Date</th>
                  <th scope="col" className="py-3 px-4 text-center">Attendees</th>
                  <th scope="col" className="py-3 px-4 text-center">Attendance Rate</th>
                  <th scope="col" className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sessionRows.map((session) => {
                  const attendees = presentBySession.get(session.id) ?? 0;
                  const rate = totalStudents > 0 ? attendees / totalStudents : 0;
                  return (
                    <tr key={session.id} className="hover:bg-surface-muted/40 ledger-motion">
                      <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                        #{session.id}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-foreground">
                        {session.startedAt ? formatter.format(new Date(session.startedAt)) : "N/A"}
                      </td>
                      <td className="py-3 px-4 text-center font-mono-tabular text-muted-foreground">
                        {attendees} / {totalStudents}
                      </td>
                      <td className="py-3 px-4 text-center">{getRateBadge(rate)}</td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/admin/courses/${encodedCode}/sessions/${session.id}`}
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          View report
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="sm:hidden divide-y divide-border">
            {sessionRows.map((session) => {
              const attendees = presentBySession.get(session.id) ?? 0;
              const rate = totalStudents > 0 ? attendees / totalStudents : 0;
              return (
                <div key={session.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-sm font-medium text-foreground">
                      Session #{session.id}
                    </span>
                    {getRateBadge(rate)}
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-mono-tabular">
                      {session.startedAt ? formatter.format(new Date(session.startedAt)) : "N/A"} ·{" "}
                      {attendees}/{totalStudents}
                    </span>
                    <Link
                      href={`/admin/courses/${encodedCode}/sessions/${session.id}`}
                      className="min-h-[44px] inline-flex items-center px-2 font-medium text-primary hover:underline"
                    >
                      Report
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
