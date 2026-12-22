const CLOSED_SESSION_STATUSES = new Set(["closed", "completed", "ended"]);

export const DEFAULT_SESSION_DURATION_MINUTES = 120;

export interface SessionWindowLike {
  status?: string | null;
  startedAt: Date | string;
  endedAt?: Date | string | null;
  duration?: number | null;
}

export function getSessionExpiry(
  session: Pick<SessionWindowLike, "startedAt" | "duration">
): Date {
  const startMs =
    session.startedAt instanceof Date
      ? session.startedAt.getTime()
      : new Date(session.startedAt).getTime();
  const durationMinutes =
    session.duration && session.duration > 0
      ? session.duration
      : DEFAULT_SESSION_DURATION_MINUTES;

  return new Date(startMs + durationMinutes * 60_000);
}

export function isSessionClosed(
  session: SessionWindowLike,
  nowMs: number = Date.now()
): boolean {
  const normalizedStatus = (session.status ?? "").trim().toLowerCase();
  if (CLOSED_SESSION_STATUSES.has(normalizedStatus)) {
    return true;
  }

  if (session.endedAt) {
    const endMs =
      session.endedAt instanceof Date
        ? session.endedAt.getTime()
        : new Date(session.endedAt).getTime();
    if (!Number.isNaN(endMs) && endMs <= nowMs) {
      return true;
    }
  }

  const expiryMs = getSessionExpiry(session).getTime();
  return !Number.isNaN(expiryMs) && expiryMs <= nowMs;
}

export function isSessionOpen(
  session: SessionWindowLike,
  nowMs: number = Date.now()
): boolean {
  return !isSessionClosed(session, nowMs);
}

export function isActiveDevice(device: { status?: string | null }): boolean {
  return (device.status ?? "").trim().toLowerCase() === "active";
}
