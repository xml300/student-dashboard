import React from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Users, CheckCircle2, CalendarClock, ShieldAlert } from "lucide-react";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/data/db";
import {
  courses,
  courseAssignments,
  students,
  users,
  lectureSessions,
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

export default async function StudentDetailsPage({
  params,
}: {
  params: Promise<{ courseId: string; studentId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Authentication Required"
        description="Please sign in to inspect student attendance records."
        action={
          <Link href="/login" className="btn-primary min-h-[44px]">
            Sign in
          </Link>
        }
      />
    );
  }

  const { studentId, courseId } = await params;
  const courseCode = decodeURIComponent(courseId);
  const parsedStudentId = Number(studentId);
  const encodedCode = encodeURIComponent(courseCode);

  const [[course], [student]] = await Promise.all([
    db.select().from(courses).where(eq(courses.code, courseCode)).limit(1),
    Number.isFinite(parsedStudentId)
      ? db
          .select({
            id: students.id,
            matricNo: students.matricNo,
            username: users.username,
          })
          .from(students)
          .innerJoin(users, eq(students.userId, users.id))
          .where(eq(students.id, parsedStudentId))
          .limit(1)
      : Promise.resolve([]),
  ]);

  if (!course || !student) {
    return (
      <EmptyState
        icon={<Users />}
        title={!course ? "Course Not Found" : "Student Not Found"}
        description="The requested student or course record could not be located."
        action={
          <Link href={`/admin/courses/${encodedCode}`} className="btn-secondary min-h-[44px]">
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
          description="You are not currently assigned to view student records for this course."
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

  const sessionRows = await db
    .select()
    .from(lectureSessions)
    .where(eq(lectureSessions.courseCode, course.code))
    .orderBy(desc(lectureSessions.startedAt));

  const studentRecords = await db
    .select()
    .from(attendanceRecords)
    .where(and(eq(attendanceRecords.studentId, student.id)));

  const recBySession = new Map<number, (typeof studentRecords)[number]>();
  for (const r of studentRecords) {
    if (r.sessionId != null) recBySession.set(r.sessionId, r);
  }

  const history = sessionRows.map((s) => {
    const rec = recBySession.get(s.id);
    const status =
      rec?.record === 1 ? "present" : rec?.record === 0 ? "absent" : "excused";
    return {
      sessionId: s.id,
      date: s.startedAt ?? s.createdAt,
      status,
      recordedAt: rec?.recordedAt ?? null,
    };
  });

  const attended = history.filter((h) => h.status === "present").length;
  const totalSessions = history.length;
  const ratePct = totalSessions > 0 ? Math.round((attended / totalSessions) * 100) : 0;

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
        <span className="font-mono-tabular text-foreground font-medium truncate">
          {student.matricNo}
        </span>
      </nav>

      <div className="ledger-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <AvatarMonogram name={student.username} size="lg" tone="primary" />
        <div className="min-w-0">
          <p className="font-mono-tabular text-xs uppercase tracking-[0.06em] text-muted-foreground">
            {course.code} · {course.name}
          </p>
          <h1 className="font-display text-2xl font-medium text-foreground truncate">
            {student.username}
          </h1>
          <p className="font-mono-tabular text-xs text-muted-foreground mt-0.5">
            Matric No: {student.matricNo}
          </p>
        </div>
      </div>

      <KpiStrip
        columns={3}
        items={[
          {
            label: "Sessions Attended",
            value: `${attended} / ${totalSessions}`,
            context: "Verified present",
            icon: <CalendarClock />,
          },
          {
            label: "Attendance Rate",
            value: totalSessions > 0 ? `${ratePct}%` : "—",
            tone:
              totalSessions === 0
                ? "default"
                : ratePct >= 75
                  ? "present"
                  : ratePct >= 50
                    ? "late"
                    : "absent",
            context: "Within this course",
            icon: <CheckCircle2 />,
          },
          {
            label: "Course Code",
            value: course.code,
            context: `${course.unit} units · Sem ${course.semester}`,
            icon: <Users />,
          },
        ]}
      />

      <section className="space-y-3">
        <SectionHeader
          headingLevel="h2"
          title="Session Attendance History"
          subtitle="Chronological check-in record for this student in this course."
        />

        {history.length === 0 ? (
          <EmptyState
            compact
            icon={<CalendarClock />}
            title="No sessions recorded"
            description="Attendance history will appear once sessions are conducted."
          />
        ) : (
          <div className="ledger-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                    <th scope="col" className="py-3 px-4 text-left">Session</th>
                    <th scope="col" className="py-3 px-4 text-left">Date</th>
                    <th scope="col" className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {history.map((item) => (
                    <tr key={item.sessionId} className="hover:bg-surface-muted/40 ledger-motion">
                      <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                        #{item.sessionId}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-foreground">
                        {item.date
                          ? new Date(item.date).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })
                          : "N/A"}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <StatusBadge status={item.status} size="sm" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
