import React, { useEffect, useState } from "react";
import { Check, FileText, Paperclip, X } from "lucide-react";
import type { AttendanceExcuseItem } from "@attendiq/shared";
import { api } from "@/lib/api";
import { StatusBadge } from "@/components/CivicPrimitives";

interface ExcuseQueuePanelProps {
  courseCode: string;
  onExcuseApproved?: () => void;
}

export default function ExcuseQueuePanel({
  courseCode,
  onExcuseApproved,
}: ExcuseQueuePanelProps) {
  const [excuses, setExcuses] = useState<AttendanceExcuseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">(
    "pending"
  );
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);

  const fetchExcuses = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ courseCode });
      if (statusFilter !== "all") qs.set("status", statusFilter);
      const data = await api.get<AttendanceExcuseItem[]>(
        `/admin/attendance/excuses?${qs.toString()}`
      );
      setExcuses(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load excuse requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExcuses();
  }, [courseCode, statusFilter]);

  const handleDecision = async (id: number, decision: "approved" | "rejected") => {
    setReviewingId(id);
    setError(null);
    try {
      await api.patch(`/admin/attendance/excuses/${id}`, {
        status: decision,
        reviewNote: notes[id]?.trim() || undefined,
      });
      await fetchExcuses();
      if (decision === "approved") {
        onExcuseApproved?.();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update excuse request.");
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <section className="ledger-surface p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="font-display text-base font-medium text-foreground">
            Student Excuse Requests
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          {(["pending", "approved", "rejected", "all"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-2.5 py-1 rounded-[5px] text-xs font-medium capitalize cursor-pointer border ${
                statusFilter === s
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-border bg-surface text-muted-foreground hover:text-foreground"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-[6px] border border-status-absent/30 bg-status-absent-soft px-3 py-2 text-xs text-status-absent">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-28 rounded-[6px] bg-surface-muted animate-pulse" />
      ) : excuses.length === 0 ? (
        <p className="text-xs text-muted-foreground py-6 text-center">
          No {statusFilter === "all" ? "" : statusFilter} excuse requests for {courseCode}.
        </p>
      ) : (
        <div className="space-y-3">
          {excuses.map((excuse) => (
            <div
              key={excuse.id}
              className="rounded-[8px] border border-border bg-surface p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {excuse.studentName || excuse.matricNo}{" "}
                    <span className="font-mono-tabular text-xs text-muted-foreground">
                      ({excuse.matricNo})
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Session #{excuse.sessionId} ·{" "}
                    {new Date(excuse.sessionStartedAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <StatusBadge
                  status={
                    excuse.status === "approved"
                      ? "present"
                      : excuse.status === "rejected"
                        ? "absent"
                        : "late"
                  }
                  label={excuse.status}
                  size="sm"
                />
              </div>

              <p className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed">
                {excuse.reason}
              </p>

              {excuse.hasAttachment && (
                <a
                  href={`/api/v1/attendance/excuses/${excuse.id}/attachment`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  <span>{excuse.attachmentName || "View attachment"}</span>
                </a>
              )}

              {excuse.status === "pending" ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-border">
                  <input
                    type="text"
                    placeholder="Optional review note..."
                    value={notes[excuse.id] ?? ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [excuse.id]: e.target.value }))
                    }
                    className="admin-input text-xs flex-1"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={reviewingId === excuse.id}
                      onClick={() => handleDecision(excuse.id, "approved")}
                      className="btn-primary text-xs min-h-[36px] disabled:opacity-55"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={reviewingId === excuse.id}
                      onClick={() => handleDecision(excuse.id, "rejected")}
                      className="btn-secondary text-xs min-h-[36px] text-status-absent border-status-absent/30 hover:bg-status-absent-soft disabled:opacity-55"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ) : excuse.reviewNote ? (
                <p className="text-xs text-muted-foreground border-t border-border pt-2">
                  Review note: {excuse.reviewNote}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
