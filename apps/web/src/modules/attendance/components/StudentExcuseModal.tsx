import React, { useState } from "react";
import { Paperclip, Send, X } from "lucide-react";
import { api } from "@/lib/api";

interface StudentExcuseModalProps {
  sessionId: number;
  courseLabel: string;
  onClose: () => void;
  onSubmitted?: () => void;
}

export default function StudentExcuseModal({
  sessionId,
  courseLabel,
  onClose,
  onSubmitted,
}: StudentExcuseModalProps) {
  const [reason, setReason] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError("Please explain your reason for absence (at least 3 characters).");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("sessionId", String(sessionId));
      formData.append("reason", reason.trim());
      if (file) {
        formData.append("attachment", file);
      }
      await api.post("/attendance/excuses", formData);
      onSubmitted?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit excuse request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-[10px] border border-border bg-surface shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
              Session #{sessionId}
            </p>
            <h2 className="font-display text-lg font-medium text-foreground">
              Request Excused Absence
            </h2>
            <p className="text-xs text-muted-foreground">{courseLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[6px] text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="rounded-[6px] border border-status-absent/30 bg-status-absent-soft px-3 py-2 text-xs text-status-absent">
              {error}
            </div>
          )}

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-foreground">Reason</span>
            <textarea
              rows={4}
              required
              placeholder="Explain why you missed or arrived late to this session..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="admin-input text-sm"
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-foreground inline-flex items-center gap-1.5">
              <Paperclip className="h-3.5 w-3.5" />
              Supporting Document (optional, PDF/PNG/JPG up to 5 MB)
            </span>
            <input
              type="file"
              accept=".pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-muted-foreground file:mr-3 file:py-1.5 file:px-3 file:rounded-[5px] file:border file:border-border file:bg-surface-muted file:text-xs file:font-medium file:text-foreground cursor-pointer"
            />
          </label>
        </div>

        <div className="px-5 py-3.5 border-t border-border bg-surface-muted/40 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary text-xs min-h-[36px]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary text-xs min-h-[36px] disabled:opacity-55"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting ? "Submitting..." : "Submit Request"}
          </button>
        </div>
      </form>
    </div>
  );
}
