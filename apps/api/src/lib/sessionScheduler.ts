import { and, eq, gte, inArray, lt, or, sql } from "drizzle-orm";
import {
  AttendanceRecords,
  AttendanceRooms,
  AuthorizedDevices,
  CourseSchedules,
  LectureSessions,
  db,
  getCourseEnrollmentIds,
  getLatestCourseSession,
  lectureSessions,
  type CourseSchedule,
} from "@attendiq/db";
import { AttendanceStatus, logger, type CheckInMethod } from "@attendiq/shared";
import { DEFAULT_QR_ROTATION_SECONDS, generateQrSecret } from "@/lib/qrCrypto";
import {
  DEFAULT_SESSION_DURATION_MINUTES,
  isActiveDevice,
  isSessionOpen,
} from "@/utils/sessions";

/**
 * Spawns a live lecture_session from a CourseSchedule template.
 * Returns the created session, or null if skipped (e.g. already open or missing BLE device).
 */
export async function spawnSessionFromSchedule(
  schedule: CourseSchedule,
  options?: { actorUserId?: number }
) {
  const latest = await getLatestCourseSession(schedule.courseCode);
  if (latest && isSessionOpen(latest)) {
    return null;
  }

  const checkInMethod = (schedule.checkInMethod || "ble") as CheckInMethod;
  let activeDevices: Awaited<ReturnType<typeof AuthorizedDevices.getByUserId>> = [];

  if (checkInMethod === "ble") {
    const ownerId = options?.actorUserId ?? schedule.createdBy;
    if (!ownerId) return null;
    const devices = await AuthorizedDevices.getByUserId(ownerId);
    activeDevices = devices.filter(isActiveDevice);
    if (activeDevices.length === 0) return null;
  }

  const qrSecret = checkInMethod === "qr" ? generateQrSecret() : null;
  const newSession = await LectureSessions.create({
    courseCode: schedule.courseCode,
    startedAt: new Date(),
    duration: schedule.duration,
    status: "open",
    checkInMethod,
    qrSecret,
    qrRotationSeconds: DEFAULT_QR_ROTATION_SECONDS,
    lateAfterMinutes: schedule.lateAfterMinutes ?? null,
    title: schedule.title ?? null,
    location: schedule.location ?? null,
    sessionType: schedule.sessionType || "lecture",
    scheduleId: schedule.id,
  });

  const enrollments = await getCourseEnrollmentIds(schedule.courseCode);
  if (enrollments.length > 0) {
    await AttendanceRecords.create(
      enrollments.map((e) => ({
        sessionId: newSession.id,
        studentId: e.studentId,
        record: AttendanceStatus.ABSENT,
      }))
    );
  }

  if (checkInMethod === "ble" && activeDevices.length > 0) {
    await AttendanceRooms.create(
      activeDevices.map((d) => ({
        sessionId: newSession.id,
        deviceUUID: d.uuid,
      }))
    );
  }

  return newSession;
}

function parseStartTimeMinutes(startTime: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(startTime.trim());
  if (!match) return null;
  const h = Number.parseInt(match[1], 10);
  const m = Number.parseInt(match[2], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export async function runAutoOpenTick(now: Date = new Date()): Promise<void> {
  const dayOfWeek = now.getDay();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);

  const schedules = await CourseSchedules.getActiveAutoOpenForDay(dayOfWeek);
  for (const sched of schedules) {
    const startMins = parseStartTimeMinutes(sched.startTime);
    if (startMins === null) continue;
    // Trigger within [startTime, startTime + 5 min] window
    if (currentMinutes < startMins || currentMinutes > startMins + 5) continue;

    const existingToday = await db
      .select({ id: lectureSessions.id })
      .from(lectureSessions)
      .where(
        and(
          eq(lectureSessions.scheduleId, sched.id),
          gte(lectureSessions.startedAt, dayStart),
          lt(lectureSessions.startedAt, dayEnd)
        )
      )
      .limit(1);

    if (existingToday.length > 0) continue;

    try {
      const created = await spawnSessionFromSchedule(sched);
      if (created) {
        logger.info("Auto-opened scheduled lecture session", {
          scheduleId: sched.id,
          sessionId: created.id,
          courseCode: sched.courseCode,
          checkInMethod: created.checkInMethod,
        });
      }
    } catch (err) {
      logger.error("Failed to auto-open scheduled lecture session", {
        scheduleId: sched.id,
        courseCode: sched.courseCode,
        err,
      });
    }
  }
}

const OPEN_STATUSES = ["open", "live", "active", "ongoing"];

/**
 * Transitions any expired open lecture_sessions rows to status = "closed"
 * with endedAt set to their scheduled expiry (startedAt + duration).
 */
export async function closeExpiredSessions(
  now: Date = new Date()
): Promise<number> {
  const effectiveDuration = sql`CASE WHEN ${lectureSessions.duration} > 0 THEN ${lectureSessions.duration} ELSE ${DEFAULT_SESSION_DURATION_MINUTES} END`;
  const computedExpiry = sql`${lectureSessions.startedAt} + (${effectiveDuration} * interval '1 minute')`;

  const closedRows = await db
    .update(lectureSessions)
    .set({
      status: "closed",
      endedAt: sql`COALESCE(${lectureSessions.endedAt}, ${computedExpiry})`,
      updatedAt: now,
    })
    .where(
      and(
        inArray(sql`LOWER(${lectureSessions.status})`, OPEN_STATUSES),
        or(
          sql`${computedExpiry} <= ${now}`,
          and(
            sql`${lectureSessions.endedAt} IS NOT NULL`,
            sql`${lectureSessions.endedAt} <= ${now}`
          )
        )
      )
    )
    .returning({ id: lectureSessions.id });

  if (closedRows.length > 0) {
    logger.info("Auto-closed expired lecture sessions", {
      count: closedRows.length,
      sessionIds: closedRows.map((r) => r.id),
    });
  }

  return closedRows.length;
}

export function startSessionScheduler(intervalMs = 60_000): () => void {
  const runTick = () => {
    void closeExpiredSessions().catch((err) => {
      logger.error("Failed to auto-close expired sessions", { err });
    });
    void runAutoOpenTick().catch((err) => {
      logger.error("Session scheduler tick failed", { err });
    });
  };

  // Sweep stale expired sessions immediately on startup
  void closeExpiredSessions().catch((err) => {
    logger.error("Initial expired session sweep failed", { err });
  });

  const timer = setInterval(runTick, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
