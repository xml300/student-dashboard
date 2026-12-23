import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import Link from "@/components/Link";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Download,
  Percent,
  Radio,
  Search,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import {
  deriveSessionStatus,
  formatLedgerDate,
  formatLedgerTime,
} from "@/utils/format";
import { exportToCsv } from "@/utils/export";
import {
  AvatarMonogram,
  EmptyState,
  KpiTile,
  StatusBadge,
} from "@/components/CivicPrimitives";

interface SessionReportApi {
  session: {
    id: number;
    courseCode: string;
    courseName: string;
    startedAt: string;
    endedAt: string | null;
    duration: number;
    status: string;
  };
  summary: {
    attendees: number;
    totalStudents: number;
    rate: number;
  };
  students: Array<{
    recordId: number;
    studentId: number;
    username: string;
    matricNo: string;
    attended: boolean;
    recordedAt: string | null;
  }>;
}

export default function AdminCourseSessionDetailPage() {
  const { courseId = "", sessionId = "" } = useParams();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "present" | "absent">(
    "all"
  );

  const { data, loading, error } = useApi<SessionReportApi>(
    () =>
      api.get<SessionReportApi>(
        `admin/lectureSessions/${encodeURIComponent(sessionId)}`
      ),
    [sessionId],
    Boolean(sessionId)
  );

  const filteredStudents = useMemo(() => {
    const rows = data?.students ?? [];
    const q = search.trim().toLowerCase();
    return rows.filter((s) => {
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "present" ? s.attended : !s.attended);
      const matchesQuery =
        !q ||
        s.username.toLowerCase().includes(q) ||
        s.matricNo.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [data?.students, search, statusFilter]);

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
        {error || "Session report not found."}
      </div>
    );
  }

  const { session, summary } = data;
  const resolvedCourseCode = session.courseCode || courseId;
  const rawRate =
    summary.totalStudents > 0
      ? summary.attendees / summary.totalStudents
      : 0;
  const pct = (rawRate * 100).toFixed(1);
  const isLive =
    deriveSessionStatus(
      session.startedAt,
      session.endedAt,
      session.duration,
      session.status
    ) === "live";

  const handleExport = () => {
    exportToCsv({
      filename: `${resolvedCourseCode}_session_${session.id}_attendance`,
      headers: ["Student", "Matric No", "Status", "Recorded At"],
      rows: filteredStudents.map((s) => [
        s.username,
        s.matricNo,
        s.attended ? "Present" : "Absent",
        s.recordedAt ? new Date(s.recordedAt).toISOString() : "",
      ]),
    });
  };

  return (
    <div className="space-y-6">
      <Link
        href={`/admin/courses/${encodeURIComponent(resolvedCourseCode)}`}
        className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground ledger-motion"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to {resolvedCourseCode}</span>
      </Link>

      <section className="ledger-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] font-mono-tabular text-xs font-medium bg-primary-soft text-primary border border-primary/20">
              {resolvedCourseCode}
            </span>
            <StatusBadge status={session.status} size="sm" />
            <span className="font-mono-tabular text-xs text-muted-foreground">
              {formatLedgerDate(session.startedAt)} ·{" "}
              {formatLedgerTime(session.startedAt)} UTC
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-foreground">
            Session #{session.id} Report — {session.courseName}
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="btn-secondary min-h-[44px] cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <Link
            href={`/admin/courses/${encodeURIComponent(resolvedCourseCode)}/attendance?sessionId=${session.id}`}
            className="btn-primary min-h-[44px]"
          >
            <Radio className="h-4 w-4" aria-hidden="true" />
            <span>{isLive ? "Live Roll Call" : "Manage Roll Call"}</span>
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiTile
          label="Attendees"
          value={`${summary.attendees} / ${summary.totalStudents}`}
          icon={<Users className="h-4 w-4" />}
        />
        <KpiTile
          label="Attendance Rate"
          value={`${pct}%`}
          icon={<Percent className="h-4 w-4" />}
          tone={rawRate >= 0.75 ? "present" : "absent"}
        />
        <KpiTile
          label="Duration"
          value={`${session.duration} min`}
          context={formatLedgerDate(session.startedAt)}
          icon={<Clock className="h-4 w-4" />}
        />
      </div>

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(["all", "present", "absent"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-2 rounded-[6px] text-xs font-medium capitalize cursor-pointer ledger-motion ${
                  statusFilter === tab
                    ? "bg-primary text-primary-foreground"
                    : "bg-surface border border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <input
              type="search"
              aria-label="Search students in session"
              placeholder="Search name or matric no…"
              className="admin-input pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <EmptyState
            compact
            icon={<CalendarDays />}
            title="No attendance records match"
            description="Adjust the status filter or search query to see students."
          />
        ) : (
          <div className="ledger-surface overflow-hidden">
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                    <th scope="col" className="py-3 px-4 text-left">
                      Student
                    </th>
                    <th scope="col" className="py-3 px-4 text-left">
                      Matric No
                    </th>
                    <th scope="col" className="py-3 px-4 text-center">
                      Status
                    </th>
                    <th scope="col" className="py-3 px-4 text-right">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStudents.map((student) => (
                    <tr
                      key={student.recordId}
                      className="hover:bg-surface-muted/50 ledger-motion"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <AvatarMonogram
                            name={student.username}
                            size="sm"
                            tone="neutral"
                          />
                          <span className="font-medium text-foreground">
                            {student.username}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                        {student.matricNo}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <StatusBadge
                          status={student.attended ? "present" : "absent"}
                          size="sm"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        {student.studentId > 0 ? (
                          <Link
                            href={`/admin/courses/${encodeURIComponent(resolvedCourseCode)}/students/${student.studentId}`}
                            className="text-xs font-medium text-primary hover:underline"
                          >
                            Student History
                          </Link>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-border">
              {filteredStudents.map((student) => (
                <div key={student.recordId} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AvatarMonogram
                        name={student.username}
                        size="sm"
                        tone="neutral"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {student.username}
                        </p>
                        <p className="font-mono-tabular text-xs text-muted-foreground truncate">
                          {student.matricNo}
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      status={student.attended ? "present" : "absent"}
                      size="sm"
                    />
                  </div>
                  {student.studentId > 0 && (
                    <div className="flex justify-end pt-1">
                      <Link
                        href={`/admin/courses/${encodeURIComponent(resolvedCourseCode)}/students/${student.studentId}`}
                        className="inline-flex min-h-[36px] items-center text-xs font-medium text-primary hover:underline"
                      >
                        Student History
                      </Link>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
