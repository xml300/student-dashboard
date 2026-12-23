export function formatLedgerDate(
  value: Date | string | null | undefined
): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function formatLedgerTime(
  value: Date | string | null | undefined
): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(d);
}

export function formatLedgerDateTime(
  value: Date | string | null | undefined
): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return `${formatLedgerDate(d)} · ${formatLedgerTime(d)} UTC`;
}

export function formatSemester(semester: number | null | undefined): string {
  if (!semester) return "Term N/A";
  if (semester === 1) return "1st Semester";
  if (semester === 2) return "2nd Semester";
  return `Semester ${semester}`;
}

export type DerivedSessionStatus = "live" | "scheduled" | "completed";

export function deriveSessionStatus(
  startedAt: Date | string | null | undefined,
  endedAt: Date | string | null | undefined,
  durationMinutes: number | null | undefined,
  explicitStatus?: string | null,
  nowMs: number = Date.now()
): DerivedSessionStatus {
  const norm = (explicitStatus ?? "").trim().toLowerCase();
  if (norm === "completed" || norm === "ended" || norm === "closed") {
    return "completed";
  }
  if (norm === "scheduled" || norm === "upcoming") {
    return "scheduled";
  }

  const isExplicitLive =
    norm === "live" ||
    norm === "open" ||
    norm === "active" ||
    norm === "ongoing";

  if (endedAt) {
    const endMs = new Date(endedAt).getTime();
    if (!Number.isNaN(endMs) && endMs <= nowMs) {
      return "completed";
    }
  }

  if (!startedAt) return isExplicitLive ? "live" : "scheduled";
  const startMs = new Date(startedAt).getTime();
  if (Number.isNaN(startMs)) return isExplicitLive ? "live" : "scheduled";

  const duration =
    durationMinutes && durationMinutes > 0 ? durationMinutes : 120;
  const expiryMs = startMs + duration * 60_000;

  if (nowMs >= expiryMs) return "completed";
  if (nowMs < startMs) return isExplicitLive ? "live" : "scheduled";
  return "live";
}

export function formatDuration(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return "—";
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function getDayBucketKey(
  value: Date | string | null | undefined
): string {
  if (!value) return "Unscheduled";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "Unscheduled";
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}
