import React from "react";
import Link from "next/link";
import { ArrowLeft, CalendarClock, ChevronRight, Users, CheckCircle2, ShieldAlert } from "lucide-react";
import { eq } from "drizzle-orm";
import { db } from "@/data/db";
import {
  courses,
  courseAssignments,
  lectureSessions,
  students,
  users,
  studentEnrollments,
  attendanceRecords,
} from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import {
  SectionHeader,
  KpiStrip,
  StatusBadge,
  EmptyState,
  AvatarMonogram,
} from "@/components/CivicPrimitives";

export const dynamic = "force-dynamic";

export default async function SessionDetailsPage({
  params,
}: {
  params: Promise<{ courseId: string; sessionId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Authentication Required"
        description="Please sign in to inspect session details."
        action={
          <Link href="/login" className="btn-primary min-h-[44px]">
            Sign in
          </Link>
        }
      />
    );
  }

  const { courseId, sessionId } = await params;
  const courseCode = decodeURIComponent(courseId);
  const parsedSessionId = Number(sessionId);

  const [[course], [session]] = await Promise.all([
    db.select().from(courses).where(eq(courses.code, courseCode)).limit(1),
    Number.isFinite(parsedSessionId)
      ? db
          .select()
          .from(lectureSessions)
          .where(eq(lectureSessions.id, parsedSessionId))
          .limit(1)
      : Promise.resolve([]),
  ]);

  if (!course || !session || session.courseCode !== course.code) {
    return (
      <EmptyState
        icon={<CalendarClock />}
        title="Session Not Found"
        description="The requested lecture session could not be located for this course."
        action={
          <Link href={`/admin/courses/${encodeURIComponent(courseCode)}`} className="btn-secondary min-h-[44px]">
            <ArrowLeft className="h-4 w-4" />
            Back to Course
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

  const effectiveCourseCode = course.code;
  const [enrolledRows, recordRows] = await Promise.all([
    db
      .select({
        studentId: students.id,
        matricNo: students.matricNo,
        username: users.username,
      })
      .from(studentEnrollments)
      .innerJoin(students, eq(studentEnrollments.studentId, students.id))
      .innerJoin(users, eq(students.userId, users.id))
      .where(eq(studentEnrollments.courseCode, effectiveCourseCode)),
    db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.sessionId, session.id)),
  ]);

  const recByStudent = new Map<number, (typeof recordRows)[number]>();
  for (const r of recordRows) {
    if (r.studentId != null) recByStudent.set(r.studentId, r);
  }

  const rows = enrolledRows
    .map((st) => {
      const rec = recByStudent.get(st.studentId);
      const status =
        rec?.record === 1 ? "present" : rec?.record === 0 ? "absent" : "excused";
      return {
        studentId: st.studentId,
        username: st.username,
        matricNo: st.matricNo,
        status,
        recordedAt: rec?.recordedAt ?? null,
      };
    })
    .sort((a, b) => a.matricNo.localeCompare(b.matricNo));

  const attendees = rows.filter((r) => r.status === "present").length;
  const totalStudents = rows.length;
  const ratePct = totalStudents > 0 ? Math.round((attendees / totalStudents) * 100) : 0;

  const formatter = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const encodedCode = encodeURIComponent(effectiveCourseCode);

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link href="/admin/courses" className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" />
          Courses
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href={`/admin/courses/${encodedCode}`} className="font-mono-tabular inline-flex items-center min-h-[44px] sm:min-h-[36px] hover:text-primary">
          {effectiveCourseCode}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-mono-tabular text-foreground font-medium">
          Session #{session.id}
        </span>
      </nav>

      <SectionHeader
        headingLevel="h1"
        eyebrow={`${effectiveCourseCode} · Session Audit`}
        title={course.name}
        subtitle={`Recorded ${session.startedAt ? formatter.format(new Date(session.startedAt)) : "N/A"} · Duration ${session.duration} min`}
        actions={
          <Link href={`/admin/courses/${encodedCode}/attendance`} className="btn-secondary min-h-[44px]">
            {isAdmin ? "Audit Attendance Roll" : "Manage Attendance"}
          </Link>
        }
      />

      <KpiStrip
        columns={3}
        items={[
          {
            label: "Attendees",
            value: `${attendees} / ${totalStudents}`,
            context: "Verified present",
            icon: <Users />,
          },
          {
            label: "Turnout Rate",
            value: totalStudents > 0 ? `${ratePct}%` : "—",
            tone:
              totalStudents === 0
                ? "default"
                : ratePct >= 75
                  ? "present"
                  : ratePct >= 50
                    ? "late"
                    : "absent",
            context: "Of enrolled roster",
            icon: <CheckCircle2 />,
          },
          {
            label: "Session Status",
            value: session.status || "Recorded",
            context: `ID #${session.id}`,
            icon: <CalendarClock />,
          },
        ]}
      />

      {rows.length === 0 ? (
        <EmptyState
          compact
          icon={<Users />}
          title="No students enrolled"
          description="Enroll students in this course to inspect session roll details."
        />
      ) : (
        <div className="ledger-surface overflow-hidden">
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  <th scope="col" className="py-3 px-4 text-left">Student</th>
                  <th scope="col" className="py-3 px-4 text-left">Matric No</th>
                  <th scope="col" className="py-3 px-4 text-left">Check-in Time</th>
                  <th scope="col" className="py-3 px-4 text-right">Status</th>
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
                    <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                      {st.recordedAt
                        ? new Date(st.recordedAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "—"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <StatusBadge status={st.status} size="sm" />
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
                    <div className="text-sm font-medium text-foreground truncate">
                      {st.username}
                    </div>
                    <div className="font-mono-tabular text-xs text-muted-foreground">
                      {st.matricNo}
                    </div>
                  </div>
                </div>
                <StatusBadge status={st.status} size="sm" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
