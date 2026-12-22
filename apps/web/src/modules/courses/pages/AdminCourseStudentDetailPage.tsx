import { useParams } from "react-router-dom";
import Link from "@/components/Link";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Percent,
  User,
} from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { formatLedgerDate, formatLedgerTime } from "@/utils/format";
import {
  AvatarMonogram,
  EmptyState,
  KpiTile,
  StatusBadge,
} from "@/components/CivicPrimitives";

interface CourseStudentDetailApi {
  student: {
    studentId: number;
    username: string;
    matricNo: string;
    attendedCount: number;
    totalSessions: number;
    attendanceRate: number;
  };
  course: {
    code: string;
    name: string;
    desc: string;
    unit: number;
    semester: number;
    status: string;
  };
  sessions: Array<{
    sessionId: number;
    startedAt: string;
    endedAt: string | null;
    duration: number;
    status: string;
    attended: boolean;
    recordedAt: string | null;
  }>;
}

export default function AdminCourseStudentDetailPage() {
  const { courseId = "", studentId = "" } = useParams();

  const { data, loading, error } = useApi<CourseStudentDetailApi>(
    () =>
      api.get<CourseStudentDetailApi>(
        `admin/courses/${encodeURIComponent(courseId)}/students/${encodeURIComponent(studentId)}`
      ),
    [courseId, studentId],
    Boolean(courseId && studentId)
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-[8px] border border-border bg-surface animate-pulse" />
        <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-[8px] border border-border bg-surface text-sm text-status-absent">
        {error || "Student attendance record not found."}
      </div>
    );
  }

  const { student, course, sessions } = data;
  const pct = (student.attendanceRate * 100).toFixed(1);

  return (
    <div className="space-y-6">
      <nav
        aria-label="Student detail breadcrumb"
        className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap"
      >
        <Link
          href="/admin/courses"
          className="inline-flex min-h-[44px] items-center gap-1.5 hover:text-foreground ledger-motion"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Courses</span>
        </Link>
        <ChevronRight
          className="h-3.5 w-3.5 text-border-strong"
          aria-hidden="true"
        />
        <Link
          href={`/admin/courses/${encodeURIComponent(course.code)}/students`}
          className="hover:text-foreground ledger-motion font-mono-tabular"
        >
          {course.code}
        </Link>
        <ChevronRight
          className="h-3.5 w-3.5 text-border-strong"
          aria-hidden="true"
        />
        <span className="font-mono-tabular font-medium text-foreground">
          {student.matricNo}
        </span>
      </nav>

      <section className="ledger-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <AvatarMonogram name={student.username} size="lg" tone="neutral" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] font-mono-tabular text-xs font-medium bg-primary-soft text-primary border border-primary/20">
                {student.matricNo}
              </span>
              <span className="font-mono-tabular text-xs text-muted-foreground">
                {course.code} · {course.name}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-foreground mt-1 truncate">
              {student.username}
            </h1>
          </div>
        </div>

        <Link
          href={`/admin/courses/${encodeURIComponent(course.code)}/students`}
          className="btn-secondary min-h-[44px] shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Roster</span>
        </Link>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiTile
          label="Attendance Rate"
          value={`${pct}%`}
          icon={<Percent className="h-4 w-4" />}
          tone={student.attendanceRate >= 0.75 ? "present" : "absent"}
        />
        <KpiTile
          label="Sessions Attended"
          value={`${student.attendedCount} / ${student.totalSessions}`}
          icon={<CalendarDays className="h-4 w-4" />}
        />
        <KpiTile
          label="Course"
          value={course.code}
          context={`${course.unit} ${course.unit === 1 ? "Unit" : "Units"} · Semester ${course.semester}`}
          icon={<BookOpen className="h-4 w-4" />}
        />
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-medium text-foreground">
            Session Attendance History
          </h2>
          <span className="font-mono-tabular text-xs text-muted-foreground">
            {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
          </span>
        </div>

        {sessions.length === 0 ? (
          <EmptyState
            compact
            icon={<User />}
            title="No sessions recorded"
            description="Lecture sessions for this course will appear here once conducted."
          />
        ) : (
          <div className="ledger-surface overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  <th scope="col" className="py-3 px-4 text-left">
                    Session
                  </th>
                  <th scope="col" className="py-3 px-4 text-left">
                    Date &amp; Time
                  </th>
                  <th scope="col" className="py-3 px-4 text-center">
                    Status
                  </th>
                  <th scope="col" className="py-3 px-4 text-right">
                    Report
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sessions.map((session) => (
                  <tr
                    key={session.sessionId}
                    className="hover:bg-surface-muted/50 ledger-motion"
                  >
                    <td className="py-3 px-4 font-mono-tabular font-medium text-foreground">
                      Session #{session.sessionId}
                    </td>
                    <td className="py-3 px-4 text-muted-foreground font-mono-tabular text-xs">
                      {formatLedgerDate(session.startedAt)} ·{" "}
                      {formatLedgerTime(session.startedAt)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <StatusBadge
                        status={session.attended ? "present" : "absent"}
                        size="sm"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/admin/courses/${encodeURIComponent(course.code)}/sessions/${session.sessionId}`}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        View Session
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
