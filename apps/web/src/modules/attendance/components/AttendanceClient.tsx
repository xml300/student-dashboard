import React, { useEffect, useState } from "react";
import Link from "@/components/Link";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  Radio,
  Smartphone,
  SquarePen,
  X,
  XCircle,
  CalendarClock,
  Users,
} from "lucide-react";
import Pagination from "@/components/Pagination";
import { api } from "@/lib/api";
import { useSlotRegistry } from "@/hooks/useSlots";
import { isSessionOpen } from "@/modules/attendance/utils/sessions";
import type {
  AdminLectureSessionClosePostResponse,
  AdminLectureSessionPostResponse,
} from "@attendiq/shared";
import {
  SectionHeader,
  StatusBadge,
  EmptyState,
  KpiStrip,
} from "@/components/CivicPrimitives";

export interface AttendanceEnrolledStudent {
  studentId: number;
  username: string;
  matricNo: string;
}

export interface AttendanceRowItem {
  recordId: number | null;
  studentId: number;
  username: string;
  matricNo: string;
  attendanceRecord: number | null;
  recordedAt: string | null;
}

export interface AttendanceSessionPayload {
  id: number;
  courseCode: string;
  startedAt: string;
  endedAt?: string | null;
  duration?: number;
  status: string;
  records: AttendanceRowItem[];
}

export interface AttendanceCourseSummary {
  code: string;
  name: string;
  description: string;
  unit: number;
  semester: number;
  enrolledCount: number;
}

interface AttendanceClientProps {
  course: AttendanceCourseSummary;
  enrolledStudents: AttendanceEnrolledStudent[];
  initialSessions: AttendanceSessionPayload[];
  initialSelectedSessionId: number | null;
  hasActiveDevice: boolean;
}

export default function AttendanceClient({
  course,
  enrolledStudents,
  initialSessions,
  initialSelectedSessionId,
  hasActiveDevice,
}: AttendanceClientProps) {
  const [sessions, setSessions] = useState<AttendanceSessionPayload[]>(initialSessions);
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(
    initialSelectedSessionId ?? initialSessions[0]?.id ?? null
  );
  const [creating, setCreating] = useState(false);
  const [closingSessionId, setClosingSessionId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [editingRow, setEditingRow] = useState<AttendanceRowItem | null>(null);
  const [modalStatus, setModalStatus] = useState<"Present" | "Absent" | "Excused">("Present");
  const [modalRemarks, setModalRemarks] = useState("");
  const recordsPerPage = 10;

  const session =
    sessions.find((s) => s.id === selectedSessionId) ?? sessions[0] ?? null;
  const openSession = sessions.find((s) => isSessionOpen(s)) ?? null;
  const isSelectedSessionOpen = session ? isSessionOpen(session) : false;

  useEffect(() => {
    if (!editingRow) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditingRow(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editingRow]);

  useEffect(() => {
    if (!openSession) return;
    const checkExpiry = () => {
      setSessions((prev) => {
        let changed = false;
        const next = prev.map((s) => {
          if (s.status !== "closed" && !isSessionOpen(s)) {
            changed = true;
            return { ...s, status: "closed" };
          }
          return s;
        });
        return changed ? next : prev;
      });
    };
    checkExpiry();
    const interval = window.setInterval(checkExpiry, 30_000);
    return () => window.clearInterval(interval);
  }, [openSession]);

  const handleSelectSession = (nextId: number) => {
    setSelectedSessionId(nextId);
    setCurrentPage(1);
    setEditingRow(null);
  };

  const records = session?.records ?? [];
  const totalPages = Math.max(1, Math.ceil(records.length / recordsPerPage));
  const paginatedRecords = records.slice(
    (currentPage - 1) * recordsPerPage,
    currentPage * recordsPerPage
  );

  const presentCount = records.filter((r) => r.attendanceRecord === 1).length;
  const absentCount = records.filter((r) => r.attendanceRecord === 0).length;
  const excusedCount = records.filter((r) => r.attendanceRecord == null).length;

  const handleInitiateSession = async () => {
    if (!hasActiveDevice) {
      setFeedback({
        type: "error",
        text: "You need an active authorized device before opening an attendance window.",
      });
      return;
    }

    setCreating(true);
    setFeedback(null);
    try {
      const created = await api.post<AdminLectureSessionPostResponse>(
        "/admin/lectureSessions",
        { courseId: course.code }
      );

      const newSessionId = created.sessionId;
      if (!newSessionId) {
        throw new Error("Server did not return a valid session ID.");
      }
      const startedIso = created.sessionStartedAt
        ? new Date(created.sessionStartedAt).toISOString()
        : new Date().toISOString();

      const newSessionPayload: AttendanceSessionPayload = {
        id: newSessionId,
        courseCode: course.code,
        startedAt: startedIso,
        endedAt: null,
        duration: created.duration,
        status: created.status || "open",
        records: enrolledStudents.map((st) => ({
          recordId: null,
          studentId: st.studentId,
          username: st.username,
          matricNo: st.matricNo,
          attendanceRecord: 0,
          recordedAt: null,
        })),
      };

      setSessions((prev) => [newSessionPayload, ...prev]);
      setSelectedSessionId(newSessionId);
      setCurrentPage(1);
      setFeedback({
        type: "success",
        text: `Lecture session #${newSessionId} opened.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not initiate lecture session.",
      });
    }
    setCreating(false);
  };

  const handleCloseSession = async (targetSessionId?: number) => {
    const targetId = targetSessionId ?? openSession?.id;
    if (!targetId) return;
    setClosingSessionId(targetId);
    setFeedback(null);
    try {
      const result = await api.post<AdminLectureSessionClosePostResponse>(
        `/admin/lectureSessions/${targetId}/close`
      );
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetId
            ? {
                ...s,
                status: result.status || "closed",
                endedAt: result.endedAt ?? new Date().toISOString(),
              }
            : s
        )
      );
      setFeedback({
        type: "success",
        text: `Lecture session #${targetId} closed. Manual attendance edits remain available.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not close lecture session.",
      });
    }
    setClosingSessionId(null);
  };

  const openEditModal = (row: AttendanceRowItem) => {
    setEditingRow(row);
    setModalStatus(
      row.attendanceRecord === 1
        ? "Present"
        : row.attendanceRecord === 0
          ? "Absent"
          : "Excused"
    );
    setModalRemarks("");
  };

  const handleSaveEdit = async () => {
    if (!editingRow || !session) return;
    setSaving(true);
    setFeedback(null);
    const nextValue = modalStatus === "Present" ? 1 : modalStatus === "Excused" ? null : 0;
    const endpoint = `/admin/courses/${encodeURIComponent(course.code)}/attendance`;
    try {
      let savedRecordId = editingRow.recordId;
      if (editingRow.recordId != null) {
        const res = await fetch(`/api/v1${endpoint}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recordId: editingRow.recordId,
            attendanceRecord: nextValue,
          }),
        });
        if (!res.ok) {
          let errMsg = `Failed to update attendance (${res.status})`;
          try {
            const body = await res.json();
            errMsg = body?.error?.message || body?.message || errMsg;
          } catch {
            // ignore non-JSON body
          }
          throw new Error(errMsg);
        }
      } else {
        const created = await api.post<{ id?: number; recordId?: number }>(endpoint, {
          sessionId: session.id,
          studentId: editingRow.studentId,
          attendanceRecord: nextValue ?? 0,
        });
        savedRecordId = created?.id ?? created?.recordId ?? null;
      }

      setSessions((prev) =>
        prev.map((s) =>
          s.id === session.id
            ? {
                ...s,
                records: s.records.map((r) =>
                  r.studentId === editingRow.studentId
                    ? {
                        ...r,
                        recordId: savedRecordId,
                        attendanceRecord: nextValue,
                        recordedAt: new Date().toISOString(),
                      }
                    : r
                ),
              }
            : s
        )
      );
      setFeedback({
        type: "success",
        text: `Updated ${editingRow.matricNo} to ${modalStatus}.`,
      });
      setEditingRow(null);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update attendance record.",
      });
    }
    setSaving(false);
  };

  const renderStatus = (val: number | null) => {
    if (val === 1) return <StatusBadge status="present" size="sm" />;
    if (val === 0) return <StatusBadge status="absent" size="sm" />;
    return <StatusBadge status="excused" size="sm" />;
  };

  const { isEnabled } = useSlotRegistry();
  const hasCourses = isEnabled("courses");
  const hasDevices = isEnabled("devices");
  const courseCodeEncoded = encodeURIComponent(course.code);

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {hasCourses ? (
          <>
            <Link
              href="/admin/courses"
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] hover:text-primary ledger-motion"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Courses
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link
              href={`/admin/courses/${courseCodeEncoded}`}
              className="font-mono-tabular inline-flex items-center min-h-[44px] sm:min-h-[36px] hover:text-primary ledger-motion"
            >
              {course.code}
            </Link>
          </>
        ) : (
          <Link
            href="/admin"
            className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] hover:text-primary ledger-motion"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Overview
          </Link>
        )}
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-foreground font-medium">Attendance</span>
      </nav>

      <SectionHeader
        headingLevel="h1"
        eyebrow={`${course.code} · ${course.unit} Units · Semester ${course.semester}`}
        title={course.name}
        subtitle={course.description || "Record and audit lecture session attendance."}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {openSession ? (
              <button
                type="button"
                onClick={() => handleCloseSession(openSession.id)}
                disabled={closingSessionId === openSession.id}
                className="btn-secondary min-h-[44px] border-status-absent/30 text-status-absent hover:bg-status-absent-soft disabled:opacity-55 disabled:cursor-not-allowed"
              >
                <XCircle className="h-4 w-4" />
                {closingSessionId === openSession.id
                  ? "Closing..."
                  : `Close Session #${openSession.id}`}
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleInitiateSession}
              disabled={!hasActiveDevice || Boolean(openSession) || creating}
              className="btn-primary min-h-[44px] disabled:opacity-55 disabled:cursor-not-allowed"
            >
              <Radio className="h-4 w-4" />
              {creating
                ? "Initiating..."
                : openSession
                  ? `Session #${openSession.id} Active`
                  : !hasActiveDevice
                    ? "Active Device Required"
                    : "Initiate Lecture Session"}
            </button>
          </div>
        }
      />

      {!hasActiveDevice && (
        <div
          role="alert"
          className="rounded-[6px] border border-status-late/30 bg-status-late-soft px-4 py-3 text-sm text-status-late flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-2.5">
            <Smartphone className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              Add an active authorized device before opening an attendance window for this course.
            </span>
          </div>
          {hasDevices && (
            <Link
              href="/admin/devices"
              className="btn-secondary shrink-0 min-h-[40px] text-xs"
            >
              Manage Devices
            </Link>
          )}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-[6px] border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
            feedback.type === "success"
              ? "bg-status-present-soft border-status-present/25 text-status-present"
              : "bg-status-absent-soft border-status-absent/25 text-status-absent"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium underline min-h-[44px] sm:min-h-[32px] px-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[4px]"
          >
            Dismiss
          </button>
        </div>
      )}

      <KpiStrip
        columns={4}
        items={[
          {
            label: "Enrolled",
            value: course.enrolledCount,
            context: "Registered students",
            icon: <Users />,
          },
          {
            label: "Present",
            value: presentCount,
            tone: "present",
            context: session ? `Session #${session.id}` : "No active session",
          },
          {
            label: "Absent",
            value: absentCount,
            tone: absentCount > 0 ? "absent" : "default",
            context: "Marked unexcused",
          },
          {
            label: "Pending / Excused",
            value: excusedCount,
            tone: excusedCount > 0 ? "late" : "default",
            context: "Awaiting check-in",
            icon: <CalendarClock />,
          },
        ]}
      />

      {sessions.length > 0 && session && (
        <section className="ledger-surface p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
              <span className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                Lecture Sessions ({sessions.length})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[240px] flex-1 sm:flex-initial">
                <select
                  aria-label="Select lecture session"
                  value={session.id}
                  onChange={(e) => handleSelectSession(Number(e.target.value))}
                  className="admin-input appearance-none pr-9 cursor-pointer text-xs"
                >
                  {sessions.map((s) => {
                    const sOpen = isSessionOpen(s);
                    const sPresent = s.records.filter((r) => r.attendanceRecord === 1).length;
                    const dateLabel = new Date(s.startedAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    });
                    return (
                      <option key={s.id} value={s.id}>
                        {`Session #${s.id} · ${dateLabel} · ${sPresent}/${s.records.length} present${sOpen ? " (Open)" : ""}`}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>

              <Link
                href={`/admin/courses/${courseCodeEncoded}/sessions/${session.id}`}
                className="btn-secondary min-h-[40px] text-xs inline-flex items-center gap-1.5 shrink-0"
              >
                <span>Session Details</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {sessions.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {sessions.slice(0, 8).map((s) => {
                const selected = s.id === session.id;
                const sOpen = isSessionOpen(s);
                const sPresent = s.records.filter((r) => r.attendanceRecord === 1).length;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectSession(s.id)}
                    className={`shrink-0 inline-flex items-center gap-2 rounded-[6px] border px-3 py-1.5 text-xs font-medium ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      selected
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border bg-surface text-muted-foreground hover:text-foreground hover:bg-surface-muted"
                    }`}
                  >
                    <span className="font-mono-tabular">#{s.id}</span>
                    <span>
                      {new Date(s.startedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                    <span className="font-mono-tabular text-[11px] opacity-80">
                      {sPresent}/{s.records.length}
                    </span>
                    {sOpen ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-status-present" aria-label="Open" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {!session ? (
        <EmptyState
          icon={<ClipboardCheck />}
          title="No lecture session recorded yet"
          description="Initiate a lecture session above to open live attendance check-in for enrolled students."
          action={
            hasActiveDevice ? (
              <button
                type="button"
                onClick={handleInitiateSession}
                disabled={creating}
                className="btn-primary min-h-[44px]"
              >
                <Radio className="h-4 w-4" />
                {creating ? "Initiating..." : "Initiate Lecture Session"}
              </button>
            ) : hasDevices ? (
              <Link href="/admin/devices" className="btn-primary min-h-[44px]">
                <Smartphone className="h-4 w-4" />
                Add Authorized Device
              </Link>
            ) : undefined
          }
        />
      ) : (
        <section className="ledger-surface overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-surface-muted/40">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-lg font-medium text-foreground">
                Session #{session.id} Attendance Roll
              </h2>
              <StatusBadge
                status={isSelectedSessionOpen ? "live" : "completed"}
                label={isSelectedSessionOpen ? "Active Window" : "Closed"}
                size="sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono-tabular text-xs text-muted-foreground">
                {new Date(session.startedAt).toLocaleString("en-US", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {session.duration ? ` · ${session.duration} min` : ""}
              </span>
              {isSelectedSessionOpen && (
                <button
                  type="button"
                  onClick={() => handleCloseSession(session.id)}
                  disabled={closingSessionId === session.id}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-[6px] border border-status-absent/30 bg-surface text-xs font-medium text-status-absent hover:bg-status-absent-soft disabled:opacity-55 ledger-motion cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {closingSessionId === session.id ? "Closing..." : "Close Window"}
                </button>
              )}
            </div>
          </div>

          {records.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No enrolled students found for this course.
            </div>
          ) : (
            <>
              {/* Desktop Ledger Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                      <th scope="col" className="py-3 px-4 text-left w-14">#</th>
                      <th scope="col" className="py-3 px-4 text-left">Student</th>
                      <th scope="col" className="py-3 px-4 text-left">Matric No</th>
                      <th scope="col" className="py-3 px-4 text-left">Status</th>
                      <th scope="col" className="py-3 px-4 text-left">Time Marked</th>
                      <th scope="col" className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedRecords.map((rec, idx) => (
                      <tr
                        key={rec.studentId}
                        className="hover:bg-surface-muted/40 ledger-motion"
                      >
                        <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                          {(currentPage - 1) * recordsPerPage + idx + 1}
                        </td>
                        <td className="py-3 px-4 font-medium text-foreground">
                          {rec.username}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                          {rec.matricNo}
                        </td>
                        <td className="py-3 px-4">{renderStatus(rec.attendanceRecord)}</td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                          {rec.recordedAt
                            ? new Date(rec.recordedAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "—"}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openEditModal(rec)}
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-[6px] border border-border bg-surface text-xs font-medium text-foreground hover:bg-surface-muted ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            <SquarePen className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Record Cards */}
              <div className="md:hidden divide-y divide-border">
                {paginatedRecords.map((rec) => (
                  <div key={rec.studentId} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-foreground truncate">
                          {rec.username}
                        </div>
                        <div className="font-mono-tabular text-xs text-muted-foreground">
                          {rec.matricNo}
                        </div>
                      </div>
                      {renderStatus(rec.attendanceRecord)}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="font-mono-tabular">
                        {rec.recordedAt
                          ? `Marked ${new Date(rec.recordedAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}`
                          : "Not recorded"}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditModal(rec)}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-[6px] border border-border bg-surface text-xs font-medium text-foreground hover:bg-surface-muted cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <SquarePen className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="px-4 py-3 border-t border-border bg-surface-muted/30">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              className="mt-0"
            />
          </div>
        </section>
      )}

      {/* Edit Attendance Modal */}
      {editingRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-attendance-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-[2px]"
          onClick={() => setEditingRow(null)}
        >
          <div
            className="w-full max-w-md rounded-[8px] border border-border bg-surface shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h3
                  id="edit-attendance-title"
                  className="font-display text-lg font-medium text-foreground"
                >
                  Update Attendance
                </h3>
                <p className="font-mono-tabular text-xs text-muted-foreground">
                  {editingRow.username} · {editingRow.matricNo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                aria-label="Close modal"
                className="h-11 w-11 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[6px] text-muted-foreground hover:text-foreground hover:bg-surface-muted cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <span
                  id="attendance-status-group-label"
                  className="block text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground mb-2"
                >
                  Attendance Status
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="attendance-status-group-label"
                  className="grid grid-cols-3 gap-2"
                >
                  {(["Present", "Absent", "Excused"] as const).map((status, idx) => {
                    const active = modalStatus === status;
                    const activeClass =
                      status === "Present"
                        ? "bg-status-present-soft text-status-present border-status-present/40"
                        : status === "Absent"
                          ? "bg-status-absent-soft text-status-absent border-status-absent/40"
                          : "bg-status-late-soft text-status-late border-status-late/40";
                    return (
                      <button
                        key={status}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        autoFocus={idx === 0}
                        onClick={() => setModalStatus(status)}
                        className={`min-h-[44px] rounded-[6px] border text-xs font-medium ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                          active
                            ? activeClass
                            : "bg-surface text-foreground border-border hover:bg-surface-muted"
                        }`}
                      >
                        {status}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="attendance-remarks"
                  className="block text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground mb-1.5"
                >
                  Remarks (optional)
                </label>
                <input
                  id="attendance-remarks"
                  type="text"
                  value={modalRemarks}
                  onChange={(e) => setModalRemarks(e.target.value)}
                  placeholder="Add verification note..."
                  className="admin-input"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="btn-secondary min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={saving}
                  className="btn-primary min-h-[44px] disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Update"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
