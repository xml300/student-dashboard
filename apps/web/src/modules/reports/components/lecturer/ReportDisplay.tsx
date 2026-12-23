"use client";

import React, { useMemo, useState } from "react";
import {
  Users,
  CalendarClock,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { KpiStrip, StatusBadge, EmptyState } from "@/components/CivicPrimitives";
import { exportTable, type ExportFormat } from "@/lib/export";
import type { AttendanceData, Summary } from "./LecturerReportContainer";

interface ReportDisplayProps {
  courseId: string;
  attendanceData: AttendanceData[];
  summary: Summary;
}

function mapStatusKind(status: string): string {
  const s = (status || "").toLowerCase();
  if (s === "present") return "present";
  if (s === "late") return "late";
  if (s.includes("excused")) return "excused";
  if (s.includes("absent")) return "absent";
  return "inactive";
}

function isAbsentOrExcused(status: string): boolean {
  const s = (status || "").toLowerCase();
  return s.includes("absent") || s.includes("excused");
}

function formatTime(dateStr: string | undefined): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return (
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    }).format(d) + " UTC"
  );
}

function formatSessionHeading(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr || "Session";
  const datePart = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
  const timePart = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(d);
  return `${datePart} · ${timePart} UTC`;
}

export default function ReportDisplay({
  courseId,
  attendanceData,
  summary,
}: ReportDisplayProps) {
  const [sessionPage, setSessionPage] = useState<Record<string, number>>({});
  const [sessionsListPage, setSessionsListPage] = useState(1);
  const [expandedSessions, setExpandedSessions] = useState<
    Record<string, boolean>
  >({});
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(
    null
  );
  const pageSize = 10;
  const sessionsPerPage = 6;

  const { groupedBySession, sessionDates, studentIds, studentMeta, attendanceMatrix } =
    useMemo(() => {
      const grouped: Record<string, AttendanceData[]> = {};
      const idsSet = new Set<number>();
      const meta: Record<number, { name: string; matricNo: string }> = {};
      const matrix: Record<number, Record<string, string>> = {};

      for (const r of attendanceData) {
        if (!grouped[r.date]) grouped[r.date] = [];
        grouped[r.date].push(r);
        idsSet.add(r.studentId);
        meta[r.studentId] = { name: r.studentName, matricNo: r.matricNo };
        if (!matrix[r.studentId]) matrix[r.studentId] = {};
        matrix[r.studentId][r.date] = r.status;
      }

      const dates = Object.keys(grouped).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
      return {
        groupedBySession: grouped,
        sessionDates: dates,
        studentIds: Array.from(idsSet),
        studentMeta: meta,
        attendanceMatrix: matrix,
      };
    }, [attendanceData]);

  const handleExport = async (type: ExportFormat) => {
    setExportingFormat(type);
    try {
      const formattedDays = sessionDates.map((el) =>
        new Date(el).toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      );
      const dayCounts = formattedDays.reduce<Record<string, number>>((acc, day) => {
        acc[day] = (acc[day] ?? 0) + 1;
        return acc;
      }, {});

      const sessionHeaders = sessionDates.map((el, idx) => {
        const day = formattedDays[idx];
        return dayCounts[day] > 1 ? `${day} (${formatTime(el)})` : day;
      });

      const headers = ["Student Name", "Matric No", ...sessionHeaders];
      const rows = studentIds.map((id) => [
        studentMeta[id]?.name ?? "",
        studentMeta[id]?.matricNo ?? String(id),
        ...sessionDates.map((date) => attendanceMatrix[id]?.[date] || "N/A"),
      ]);

      await exportTable(type, {
        filename: `${courseId}_attendance_report`,
        title: `${courseId} Attendance Report`,
        subtitle: `${studentIds.length} students across ${sessionDates.length} ${sessionDates.length === 1 ? "session" : "sessions"}`,
        sheetName: "Attendance",
        headers,
        rows,
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const avgRate =
    typeof summary.avgAttendance === "number" && !Number.isNaN(summary.avgAttendance)
      ? summary.avgAttendance
      : null;

  const totalSessionListPages = Math.max(
    1,
    Math.ceil(sessionDates.length / sessionsPerPage)
  );
  const safeSessionsListPage = Math.min(sessionsListPage, totalSessionListPages);
  const visibleSessionDates = sessionDates.slice(
    (safeSessionsListPage - 1) * sessionsPerPage,
    safeSessionsListPage * sessionsPerPage
  );

  const isSessionExpanded = (sessionDate: string, idxOnPage: number) =>
    sessionDate in expandedSessions
      ? Boolean(expandedSessions[sessionDate])
      : idxOnPage === 0;

  const toggleSessionExpanded = (sessionDate: string, current: boolean) => {
    setExpandedSessions((prev) => ({
      ...prev,
      [sessionDate]: !current,
    }));
  };

  return (
    <div className="space-y-6">
      <KpiStrip
        columns={4}
        items={[
          {
            label: "Total Students",
            value: summary.totalStudents ?? studentIds.length,
            context: "Enrolled in course",
            icon: <Users />,
          },
          {
            label: "Total Sessions",
            value: summary.totalSessions ?? sessionDates.length,
            context: "In attendance ledger",
            icon: <CalendarClock />,
          },
          {
            label: "Attendance Rate",
            value: avgRate !== null ? `${avgRate}%` : "—",
            tone:
              avgRate === null
                ? "default"
                : avgRate >= 75
                  ? "present"
                  : avgRate >= 50
                    ? "late"
                    : "absent",
            context: "Average turnout",
            icon: <CheckCircle2 />,
          },
          {
            label: "Total Absences",
            value: summary.totalAbsences ?? 0,
            tone: (summary.totalAbsences ?? 0) > 0 ? "absent" : "default",
            context: "Excused & unexcused",
            icon: <XCircle />,
          },
        ]}
      />

      <section className="ledger-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-border bg-surface-muted/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-medium text-foreground">
              Session Attendance Details
            </h2>
            <p className="font-mono-tabular text-xs text-muted-foreground">
              {attendanceData.length} filtered records across {sessionDates.length}{" "}
              {sessionDates.length === 1 ? "session" : "sessions"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleExport("csv")}
              disabled={attendanceData.length === 0 || exportingFormat !== null}
              className="btn-secondary min-h-[44px] sm:min-h-[38px] px-3 text-xs disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {exportingFormat === "csv" ? "Exporting..." : "CSV"}
            </button>
            <button
              type="button"
              onClick={() => handleExport("xlsx")}
              disabled={attendanceData.length === 0 || exportingFormat !== null}
              className="btn-secondary min-h-[44px] sm:min-h-[38px] px-3 text-xs disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {exportingFormat === "xlsx" ? "Exporting..." : "XLSX"}
            </button>
            <button
              type="button"
              onClick={() => handleExport("pdf")}
              disabled={attendanceData.length === 0 || exportingFormat !== null}
              className="btn-secondary min-h-[44px] sm:min-h-[38px] px-3 text-xs disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5" />
              {exportingFormat === "pdf" ? "Exporting..." : "PDF"}
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {attendanceData.length === 0 ? (
            <EmptyState
              compact
              icon={<CalendarClock />}
              title="No attendance records match"
              description="Adjust your filters or select a course with recorded lecture sessions."
            />
          ) : (
            <>
              {visibleSessionDates.map((sessionDate, idx) => {
                const records = groupedBySession[sessionDate] || [];
                const expanded = isSessionExpanded(sessionDate, idx);
                const presentCount = records.filter((r) => {
                  const s = (r.status || "").toLowerCase();
                  return s === "present" || s === "late";
                }).length;
                const currentPage = sessionPage[sessionDate] || 1;
                const totalPages = Math.max(
                  1,
                  Math.ceil(records.length / pageSize)
                );
                const paginatedRecords = records.slice(
                  (currentPage - 1) * pageSize,
                  currentPage * pageSize
                );

                return (
                  <div
                    key={sessionDate}
                    className="rounded-[6px] border border-border overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => toggleSessionExpanded(sessionDate, expanded)}
                      className="w-full min-h-[48px] px-4 py-3 bg-surface-muted/40 hover:bg-surface-muted flex items-center justify-between gap-3 text-left ledger-motion cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {expanded ? (
                          <ChevronDown
                            className="h-4 w-4 text-muted-foreground shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronRight
                            className="h-4 w-4 text-muted-foreground shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="font-display text-base font-medium text-foreground truncate">
                          {formatSessionHeading(sessionDate)}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-xs text-muted-foreground whitespace-nowrap shrink-0">
                        {presentCount}/{records.length} present
                      </span>
                    </button>

                    {expanded && (
                      <div className="p-3 sm:p-4 space-y-3 border-t border-border bg-surface">
                        {/* Desktop Table */}
                        <div className="hidden md:block rounded-[6px] border border-border overflow-hidden">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Student</TableHead>
                                <TableHead>Matric No</TableHead>
                                <TableHead>Scheduled</TableHead>
                                <TableHead>Check-in</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Notes</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {paginatedRecords.map((record, rIdx) => {
                                const checkInDisplay = isAbsentOrExcused(
                                  record.status
                                )
                                  ? "—"
                                  : formatTime(record.checkInTime);
                                return (
                                  <TableRow key={`${record.studentId}-${rIdx}`}>
                                    <TableCell className="font-medium text-foreground">
                                      {record.studentName}
                                    </TableCell>
                                    <TableCell className="font-mono-tabular text-xs text-muted-foreground">
                                      {record.matricNo}
                                    </TableCell>
                                    <TableCell className="font-mono-tabular text-xs text-muted-foreground">
                                      {formatTime(record.scheduledTime)}
                                    </TableCell>
                                    <TableCell className="font-mono-tabular text-xs text-muted-foreground">
                                      {checkInDisplay}
                                    </TableCell>
                                    <TableCell>
                                      <StatusBadge
                                        status={mapStatusKind(record.status)}
                                        label={record.status}
                                        size="sm"
                                      />
                                    </TableCell>
                                    <TableCell className="text-xs text-muted-foreground">
                                      {record.notes || "—"}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </div>

                        {/* Mobile Stacked Cards */}
                        <div className="md:hidden divide-y divide-border rounded-[6px] border border-border overflow-hidden">
                          {paginatedRecords.map((record, rIdx) => {
                            const checkInDisplay = isAbsentOrExcused(
                              record.status
                            )
                              ? "—"
                              : formatTime(record.checkInTime);
                            return (
                              <div
                                key={`${record.studentId}-${rIdx}`}
                                className="p-3.5 space-y-2 bg-surface"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-foreground truncate">
                                      {record.studentName}
                                    </p>
                                    <p className="font-mono-tabular text-xs text-muted-foreground">
                                      {record.matricNo}
                                    </p>
                                  </div>
                                  <StatusBadge
                                    status={mapStatusKind(record.status)}
                                    label={record.status}
                                    size="sm"
                                  />
                                </div>
                                <div className="flex items-center justify-between text-xs text-muted-foreground font-mono-tabular">
                                  <span>Check-in: {checkInDisplay}</span>
                                  <span>{record.notes || "—"}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {totalPages > 1 && (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              className="btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs disabled:opacity-50"
                              disabled={currentPage === 1}
                              onClick={() =>
                                setSessionPage((prev) => ({
                                  ...prev,
                                  [sessionDate]: currentPage - 1,
                                }))
                              }
                            >
                              Previous
                            </button>
                            <span className="font-mono-tabular text-xs text-muted-foreground px-2">
                              Page {currentPage} of {totalPages}
                            </span>
                            <button
                              type="button"
                              className="btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs disabled:opacity-50"
                              disabled={currentPage === totalPages}
                              onClick={() =>
                                setSessionPage((prev) => ({
                                  ...prev,
                                  [sessionDate]: currentPage + 1,
                                }))
                              }
                            >
                              Next
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {totalSessionListPages > 1 && (
                <div className="pt-2 flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs text-muted-foreground">
                    Sessions {(safeSessionsListPage - 1) * sessionsPerPage + 1}–
                    {Math.min(
                      safeSessionsListPage * sessionsPerPage,
                      sessionDates.length
                    )}{" "}
                    of {sessionDates.length}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs disabled:opacity-50"
                      disabled={safeSessionsListPage === 1}
                      onClick={() =>
                        setSessionsListPage(safeSessionsListPage - 1)
                      }
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs disabled:opacity-50"
                      disabled={safeSessionsListPage === totalSessionListPages}
                      onClick={() =>
                        setSessionsListPage(safeSessionsListPage + 1)
                      }
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
