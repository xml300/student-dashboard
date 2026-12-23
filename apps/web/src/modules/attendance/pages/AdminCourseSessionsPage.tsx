import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import Link from "@/components/Link";
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Download,
  Plus,
} from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import {
  deriveSessionStatus,
  formatLedgerDate,
  formatLedgerTime,
} from "@/utils/format";
import { exportToCsv } from "@/utils/export";
import Pagination from "@/components/Pagination";
import { EmptyState, StatusBadge } from "@/components/CivicPrimitives";

interface CourseDetailForSessions {
  course: {
    code: string;
    name: string;
    unit: number;
    semester: number;
    status: string;
  };
  sessions: Array<{
    id: number;
    startedAt: string;
    endedAt: string | null;
    duration: number;
    status: string;
  }>;
  attendance: Array<{
    recordId: number;
    sessionId: number | null;
    studentId: number | null;
    record: number | null;
  }>;
}

const SESSIONS_PER_PAGE = 10;

export default function AdminCourseSessionsPage() {
  const { courseId = "" } = useParams();
  const [currentPage, setCurrentPage] = useState(1);

  const { data, loading, error } = useApi<CourseDetailForSessions>(
    () =>
      api.get<CourseDetailForSessions>(
        `admin/courses/${encodeURIComponent(courseId)}/detail`
      ),
    [courseId],
    Boolean(courseId)
  );

  const sessionSummaries = useMemo(() => {
    if (!data) return [];
    const bySession = new Map<number, { attendees: number; total: number }>();
    for (const row of data.attendance) {
      if (row.sessionId == null) continue;
      const entry = bySession.get(row.sessionId) ?? { attendees: 0, total: 0 };
      entry.total += 1;
      if ((row.record ?? 0) === 1) entry.attendees += 1;
      bySession.set(row.sessionId, entry);
    }

    const nowMs = Date.now();
    return data.sessions.map((s) => {
      const counts = bySession.get(s.id) ?? { attendees: 0, total: 0 };
      const rate = counts.total > 0 ? counts.attendees / counts.total : 0;
      const derivedStatus = deriveSessionStatus(
        s.startedAt,
        s.endedAt,
        s.duration,
        s.status,
        nowMs
      );
      return {
        ...s,
        derivedStatus,
        attendees: counts.attendees,
        totalStudents: counts.total,
        rate,
      };
    });
  }, [data]);

  if (loading) {
    return (
      <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-[8px] border border-border bg-surface text-sm text-status-absent">
        {error || "Unable to load course sessions."}
      </div>
    );
  }

  const totalPages = Math.max(
    1,
    Math.ceil(sessionSummaries.length / SESSIONS_PER_PAGE)
  );
  const start = (currentPage - 1) * SESSIONS_PER_PAGE;
  const pageItems = sessionSummaries.slice(start, start + SESSIONS_PER_PAGE);

  const handleExport = () => {
    exportToCsv({
      filename: `${data.course.code}_sessions_report`,
      headers: [
        "Session ID",
        "Started At",
        "Duration (min)",
        "Status",
        "Attendees",
        "Total Students",
        "Attendance Rate (%)",
      ],
      rows: sessionSummaries.map((s) => [
        s.id,
        s.startedAt,
        s.duration,
        s.derivedStatus,
        s.attendees,
        s.totalStudents,
        (s.rate * 100).toFixed(1),
      ]),
    });
  };

  return (
    <div className="space-y-6">
      <nav
        aria-label="Course sessions breadcrumb"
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
          href={`/admin/courses/${encodeURIComponent(data.course.code)}`}
          className="hover:text-foreground ledger-motion font-mono-tabular"
        >
          {data.course.code}
        </Link>
        <ChevronRight
          className="h-3.5 w-3.5 text-border-strong"
          aria-hidden="true"
        />
        <span className="font-medium text-foreground">Sessions</span>
      </nav>

      <section className="ledger-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] font-mono-tabular text-xs font-medium bg-primary-soft text-primary border border-primary/20">
            {data.course.code}
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-foreground">
            {data.course.name} — Sessions
          </h1>
          <p className="text-xs text-muted-foreground font-mono-tabular">
            {sessionSummaries.length}{" "}
            {sessionSummaries.length === 1 ? "session" : "sessions"} recorded
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleExport}
            disabled={sessionSummaries.length === 0}
            className="btn-secondary min-h-[44px] cursor-pointer disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export Report</span>
          </button>
          <Link
            href={`/admin/courses/${encodeURIComponent(data.course.code)}/attendance`}
            className="btn-primary min-h-[44px]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Take Attendance</span>
          </Link>
        </div>
      </section>

      {sessionSummaries.length === 0 ? (
        <EmptyState
          compact
          icon={<CalendarDays />}
          title="No sessions yet"
          description="Start an attendance session to begin recording student check-ins."
        />
      ) : (
        <>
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
                  <th scope="col" className="py-3 px-4 text-center">
                    Attendees
                  </th>
                  <th scope="col" className="py-3 px-4 text-center">
                    Rate
                  </th>
                  <th scope="col" className="py-3 px-4 text-right">
                    Report
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageItems.map((session) => (
                  <tr
                    key={session.id}
                    className="hover:bg-surface-muted/50 ledger-motion"
                  >
                    <td className="py-3 px-4 font-mono-tabular font-medium text-foreground">
                      Session #{session.id}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                      {formatLedgerDate(session.startedAt)} ·{" "}
                      {formatLedgerTime(session.startedAt)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <StatusBadge status={session.derivedStatus} size="sm" />
                    </td>
                    <td className="py-3 px-4 text-center font-mono-tabular">
                      {session.attendees} / {session.totalStudents}
                    </td>
                    <td className="py-3 px-4 text-center font-mono-tabular">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          session.rate >= 0.75
                            ? "bg-status-present/10 text-status-present"
                            : "bg-status-absent/10 text-status-absent"
                        }`}
                      >
                        {(session.rate * 100).toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/admin/courses/${encodeURIComponent(data.course.code)}/sessions/${session.id}`}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        View Report
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          )}
        </>
      )}
    </div>
  );
}
