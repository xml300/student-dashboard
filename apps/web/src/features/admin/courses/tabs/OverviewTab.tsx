import React from "react";
import Link from "@/components/Link";
import { ArrowRight, CalendarClock, ClipboardCheck, FileBarChart2 } from "lucide-react";
import type { Session, CourseDisplay } from "@attendiq/shared";
import { StatusBadge, EmptyState } from "@/components/CivicPrimitives";
import { MODULES } from "@/lib/features";

function formatDateSafe(value: unknown): string {
  if (!value) return "Not scheduled";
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

const OverviewTab = ({
  course,
  isAdmin = false,
}: {
  course: CourseDisplay;
  isAdmin?: boolean;
}) => {
  const sessionsPerPage = 5;
  const [currentPage, setCurrentPage] = React.useState(1);
  const sessions = Array.isArray(course.recentSessions) ? course.recentSessions : [];
  const totalPages = Math.max(1, Math.ceil(sessions.length / sessionsPerPage));
  const currentSessions = sessions.slice(
    (currentPage - 1) * sessionsPerPage,
    currentPage * sessionsPerPage
  );
  const courseCode = encodeURIComponent(course.courseCode || "");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="ledger-surface p-4">
            <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
              Last Attendance Recorded
            </div>
            <div className="font-mono-tabular text-base font-medium text-foreground mt-1.5">
              {course.lastAttendance ? formatDateSafe(course.lastAttendance) : "No sessions yet"}
            </div>
          </div>
          <div className="ledger-surface p-4">
            <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
              Estimated Next Session
            </div>
            <div className="font-mono-tabular text-base font-medium text-foreground mt-1.5">
              {course.nextSession ? formatDateSafe(course.nextSession) : "Not scheduled"}
            </div>
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="font-display text-lg font-medium text-foreground">
            Recent Sessions
          </h2>

          {sessions.length === 0 ? (
            <EmptyState
              compact
              icon={<CalendarClock />}
              title="No sessions recorded yet"
              description="Initiate a lecture session to start building this course ledger."
              action={
                MODULES.attendance ? (
                  <Link
                    href={`/admin/courses/${courseCode}/attendance`}
                    className="btn-primary min-h-[44px]"
                  >
                    {isAdmin ? "Audit Attendance Roll" : "Take Attendance"}
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <div className="ledger-surface overflow-hidden">
              {/* Desktop Table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                      <th scope="col" className="py-3 px-4 text-left">Session Date</th>
                      <th scope="col" className="py-3 px-4 text-center">Attendees</th>
                      <th scope="col" className="py-3 px-4 text-center">Rate</th>
                      {MODULES.attendance && (
                        <th scope="col" className="py-3 px-4 text-right">Action</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {currentSessions.map((session: Session, index: number) => (
                      <tr
                        key={session.id ?? index}
                        className="hover:bg-surface-muted/50 ledger-motion"
                      >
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
                              View details
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards */}
              <div className="sm:hidden divide-y divide-border">
                {currentSessions.map((session: Session, index: number) => (
                  <div key={session.id ?? index} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-sm font-medium text-foreground">
                        {formatDateSafe(session.sessionDatetime ?? session.date)}
                      </span>
                      {getRateBadge(session.rate)}
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="font-mono-tabular">
                        {session.attendees ?? 0} / {session.totalStudents ?? 0} present
                      </span>
                      {MODULES.attendance && (
                        <Link
                          href={`/admin/courses/${courseCode}/sessions/${session.id}`}
                          className="inline-flex items-center gap-1 min-h-[44px] px-2 font-medium text-primary hover:underline"
                        >
                          Details
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-border bg-surface-muted/40">
                  <button
                    type="button"
                    className="btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs disabled:opacity-50"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </button>
                  <span className="font-mono-tabular text-xs text-muted-foreground">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs disabled:opacity-50"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <aside className="space-y-4">
        <div className="ledger-surface p-5 space-y-3">
          <h3 className="font-display text-base font-medium text-foreground">
            Quick Actions
          </h3>
          <div className="flex flex-col gap-2.5">
            {MODULES.attendance && (
              <Link
                href={`/admin/courses/${courseCode}/attendance`}
                className="btn-primary w-full min-h-[44px]"
              >
                <ClipboardCheck className="h-4 w-4" />
                {isAdmin ? "Audit Attendance Roll" : "Take Attendance Now"}
              </Link>
            )}
            {MODULES.reports && (
              <Link
                href={`/admin/attendance-reports?courseId=${courseCode}`}
                className="btn-secondary w-full min-h-[44px]"
              >
                <FileBarChart2 className="h-4 w-4" />
                Generate Report
              </Link>
            )}
            <Link
              href={`/admin/courses/${courseCode}/sessions`}
              className="btn-secondary w-full min-h-[44px]"
            >
              <CalendarClock className="h-4 w-4" />
              Full Session Log
            </Link>
          </div>
        </div>
      </aside>
    </div>
  );
};

export default OverviewTab;
