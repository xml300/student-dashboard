import React from "react";
import Link from "@/components/Link";
import { ArrowRight, CalendarClock, Plus } from "lucide-react";
import type { CourseDisplay } from "@attendiq/shared";
import Pagination from "@/components/admin/Pagination";
import { StatusBadge, EmptyState } from "@/components/CivicPrimitives";
import { MODULES } from "@/lib/features";

function formatDateSafe(value: unknown): string {
  if (!value) return "N/A";
  const d = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getRateBadge(rate: number) {
  const pct = Math.round((Number(rate) || 0) * 100);
  if (pct >= 75) return <StatusBadge status="present" label={`${pct}%`} size="sm" />;
  if (pct >= 50) return <StatusBadge status="late" label={`${pct}%`} size="sm" />;
  return <StatusBadge status="absent" label={`${pct}%`} size="sm" />;
}

const SessionsTab = ({ course }: { course: CourseDisplay }) => {
  const sessions = Array.isArray(course.recentSessions) ? course.recentSessions : [];
  const sessionsPerPage = 10;
  const [currentPage, setCurrentPage] = React.useState(1);
  const totalPages = Math.max(1, Math.ceil(sessions.length / sessionsPerPage));
  const currentSessions = sessions.slice(
    (currentPage - 1) * sessionsPerPage,
    currentPage * sessionsPerPage
  );
  const courseCode = encodeURIComponent(course.courseCode || "");

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="font-display text-lg font-medium text-foreground">
          Course Sessions ({sessions.length})
        </h2>
        {MODULES.attendance && (
          <Link
            href={`/admin/courses/${courseCode}/attendance`}
            className="btn-primary min-h-[44px] self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            Start / Manage Session
          </Link>
        )}
      </div>

      {sessions.length === 0 ? (
        <EmptyState
          compact
          icon={<CalendarClock />}
          title="No lecture sessions found"
          description="Open attendance capture to record the first lecture session for this course."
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
                  {MODULES.attendance && (
                    <th scope="col" className="py-3 px-4 text-right">Report</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {currentSessions.map((session, index) => (
                  <tr
                    key={session.id ?? index}
                    className="hover:bg-surface-muted/50 ledger-motion"
                  >
                    <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                      #{session.id}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-foreground">
                      {formatDateSafe(session.sessionDatetime ?? session.date)}
                    </td>
                    <td className="py-3 px-4 text-center font-mono-tabular text-muted-foreground">
                      {session.attendees ?? 0} / {session.totalStudents ?? 0}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {getRateBadge(session.rate)}
                    </td>
                    {MODULES.attendance && (
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/admin/courses/${courseCode}/sessions/${session.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          View report
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="sm:hidden divide-y divide-border">
            {currentSessions.map((session, index) => (
              <div key={session.id ?? index} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-sm font-medium text-foreground">
                    Session #{session.id}
                  </span>
                  {getRateBadge(session.rate)}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-mono-tabular">
                    {formatDateSafe(session.sessionDatetime ?? session.date)} ·{" "}
                    {session.attendees ?? 0}/{session.totalStudents ?? 0}
                  </span>
                  {MODULES.attendance && (
                    <Link
                      href={`/admin/courses/${courseCode}/sessions/${session.id}`}
                      className="inline-flex items-center gap-1 min-h-[44px] px-2 font-medium text-primary hover:underline"
                    >
                      Report
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />
    </div>
  );
};

export default SessionsTab;
