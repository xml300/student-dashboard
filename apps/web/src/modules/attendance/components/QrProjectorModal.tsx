import React, { useEffect, useState } from "react";
import { QrCode, RefreshCw, X } from "lucide-react";
import type { AdminLectureSessionQrGetResponse } from "@attendiq/shared";
import { api } from "@/lib/api";
import QrCodeSvg from "./QrCodeSvg";

interface QrProjectorModalProps {
  sessionId: number;
  courseCode: string;
  courseName: string;
  onClose: () => void;
}

export default function QrProjectorModal({
  sessionId,
  courseCode,
  courseName,
  onClose,
}: QrProjectorModalProps) {
  const [payload, setPayload] = useState<AdminLectureSessionQrGetResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const fetchQr = async () => {
    try {
      const data = await api.get<AdminLectureSessionQrGetResponse>(
        `/admin/lectureSessions/${sessionId}/qr`
      );
      setPayload(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load QR code.");
    }
  };

  useEffect(() => {
    fetchQr();
  }, [sessionId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!payload) return;
    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(payload.expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining <= 1) {
        fetchQr();
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [payload?.expiresAt, sessionId]);

  const qrUrl = payload
    ? `${window.location.origin}/attendance/${sessionId}?qr=${encodeURIComponent(payload.qrPayload)}`
    : "";

  const progressPct = payload
    ? Math.max(0, Math.min(100, (secondsLeft / payload.rotationSeconds) * 100))
    : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-projector-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-[10px] border border-border bg-surface shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border bg-surface-muted/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <QrCode className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
                {courseCode} · Session #{sessionId}
              </p>
              <h2
                id="qr-projector-title"
                className="font-display text-lg font-medium text-foreground truncate"
              >
                {courseName}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR projector"
            className="p-2 rounded-[6px] text-muted-foreground hover:text-foreground hover:bg-surface-muted cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center text-center space-y-5">
          {error ? (
            <div className="w-full rounded-[6px] border border-status-absent/30 bg-status-absent-soft p-4 text-sm text-status-absent">
              {error}
            </div>
          ) : !payload ? (
            <div className="h-64 w-64 rounded-[8px] bg-surface-muted animate-pulse" />
          ) : (
            <>
              <div className="rounded-[10px] border border-border bg-white p-3 shadow-xs">
                <QrCodeSvg value={qrUrl} size={256} />
              </div>

              <div className="w-full space-y-2">
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                  Or enter 6-digit code
                </p>
                <div className="font-mono-tabular text-4xl sm:text-5xl font-semibold tracking-[0.22em] text-foreground select-all">
                  {payload.pin.slice(0, 3)} {payload.pin.slice(3)}
                </div>
              </div>

              <div className="w-full space-y-1.5">
                <div className="h-2 w-full rounded-full bg-surface-muted overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-1000 ease-linear"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground font-mono-tabular">
                  <span>Rotates every {payload.rotationSeconds}s</span>
                  <span>Refreshing in {secondsLeft}s</span>
                </div>
              </div>
            </>
          )}

          <div className="w-full flex items-center justify-between pt-2 border-t border-border">
            <button
              type="button"
              onClick={fetchQr}
              className="btn-secondary text-xs min-h-[38px]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Now
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-primary text-xs min-h-[38px]"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
