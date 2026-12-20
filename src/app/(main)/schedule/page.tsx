import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/data/db";
import {
  attendanceRecords,
  courses,
  lectureSessions,
  studentEnrollments,
} from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  deriveSessionStatus,
  formatDuration,
  formatLedgerDate,
  formatLedgerTime,
  getDayBucketKey,
} from "../_lib/format";
import ScheduleClient, { type ScheduleSessionItem } from "./ScheduleClient";

export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  const user = await getCurrentUser();
  const studentId = user?.studentId;

  if (!studentId) {
    return <ScheduleClient sessions={[]} enrolledCourseCount={0} />;
  }

  const enrolledRows = await db
    .select({
      code: studentEnrollments.courseCode,
    })
    .from(studentEnrollments)
    .where(eq(studentEnrollments.studentId, studentId));

  const enrolledCodes = enrolledRows
    .map((r) => r.code)
    .filter((c): c is string => Boolean(c));

  if (enrolledCodes.length === 0) {
    return <ScheduleClient sessions={[]} enrolledCourseCount={0} />;
  }

  const [sessionRows, myRecords] = await Promise.all([
    db
      .select({
        id: lectureSessions.id,
        courseCode: lectureSessions.courseCode,
        courseName: courses.name,
        startedAt: lectureSessions.startedAt,
        endedAt: lectureSessions.endedAt,
        duration: lectureSessions.duration,
        status: lectureSessions.status,
      })
      .from(lectureSessions)
      .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
      .where(inArray(lectureSessions.courseCode, enrolledCodes))
      .orderBy(desc(lectureSessions.startedAt)),
    db
      .select({
        sessionId: attendanceRecords.sessionId,
        record: attendanceRecords.record,
      })
      .from(attendanceRecords)
      .where(eq(attendanceRecords.studentId, studentId)),
  ]);

  const recordMap = new Map<number, "present" | "absent">();
  for (const r of myRecords) {
    if (r.sessionId !== null) {
      recordMap.set(r.sessionId, r.record === 1 ? "present" : "absent");
    }
  }

  const nowMs = Date.now();
  const sessions: ScheduleSessionItem[] = sessionRows.map((s) => ({
    id: s.id,
    courseCode: s.courseCode ?? "COURSE",
    courseName: s.courseName ?? s.courseCode ?? "Lecture Session",
    startedAtIso: s.startedAt ? s.startedAt.toISOString() : null,
    dateLabel: formatLedgerDate(s.startedAt),
    timeLabel: s.startedAt ? `${formatLedgerTime(s.startedAt)} UTC` : "TBA",
    dayBucket: getDayBucketKey(s.startedAt),
    durationLabel: formatDuration(s.duration),
    status: deriveSessionStatus(
      s.startedAt,
      s.endedAt,
      s.duration,
      s.status,
      nowMs
    ),
    myRecord: recordMap.get(s.id) ?? null,
  }));

  return (
    <ScheduleClient
      sessions={sessions}
      enrolledCourseCount={enrolledCodes.length}
    />
  );
}
