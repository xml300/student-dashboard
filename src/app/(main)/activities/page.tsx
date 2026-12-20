import { desc, eq } from "drizzle-orm";
import { db } from "@/data/db";
import {
  attendanceRecords,
  authorizedDevices,
  courses,
  lectureSessions,
  studentEnrollments,
} from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { formatLedgerDate, formatLedgerTime } from "../_lib/format";
import ActivitiesClient, {
  type StudentActivityItem,
} from "./ActivitiesClient";

export const dynamic = "force-dynamic";

export default async function ActivitiesPage() {
  const user = await getCurrentUser();
  const studentId = user?.studentId;
  const userId = user?.id;

  if (!userId) {
    return <ActivitiesClient initialActivities={[]} />;
  }

  const [attendanceRows, enrollmentRows, deviceRows] = await Promise.all([
    studentId
      ? db
          .select({
            id: attendanceRecords.id,
            record: attendanceRecords.record,
            recordedAt: attendanceRecords.recordedAt,
            sessionStart: lectureSessions.startedAt,
            courseCode: lectureSessions.courseCode,
            courseName: courses.name,
          })
          .from(attendanceRecords)
          .leftJoin(
            lectureSessions,
            eq(attendanceRecords.sessionId, lectureSessions.id)
          )
          .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
          .where(eq(attendanceRecords.studentId, studentId))
          .orderBy(desc(attendanceRecords.recordedAt))
      : Promise.resolve([]),
    studentId
      ? db
          .select({
            id: studentEnrollments.id,
            courseCode: studentEnrollments.courseCode,
            courseName: courses.name,
            enrollmentStatus: studentEnrollments.enrollmentStatus,
            enrollmentDate: studentEnrollments.enrollmentDate,
          })
          .from(studentEnrollments)
          .leftJoin(courses, eq(studentEnrollments.courseCode, courses.code))
          .where(eq(studentEnrollments.studentId, studentId))
          .orderBy(desc(studentEnrollments.enrollmentDate))
      : Promise.resolve([]),
    db
      .select({
        id: authorizedDevices.id,
        uuid: authorizedDevices.uuid,
        type: authorizedDevices.type,
        status: authorizedDevices.status,
        authorizedAt: authorizedDevices.authorizedAt,
      })
      .from(authorizedDevices)
      .where(eq(authorizedDevices.userId, userId))
      .orderBy(desc(authorizedDevices.authorizedAt)),
  ]);

  const items: StudentActivityItem[] = [];

  for (const row of attendanceRows) {
    const stamp = row.sessionStart ?? row.recordedAt;
    const isPresent = row.record === 1;
    const code = row.courseCode ?? "COURSE";
    items.push({
      id: `att-${row.id}`,
      category: "Attendance",
      action: isPresent ? "Attendance Verified" : "Session Missed",
      details: `${isPresent ? "Marked present for" : "Recorded absent in"} ${row.courseName ?? code}.`,
      affectedItem: code,
      status: isPresent ? "present" : "absent",
      timestampMs: stamp ? new Date(stamp).getTime() : 0,
      dateLabel: formatLedgerDate(stamp),
      timeLabel: stamp ? `${formatLedgerTime(stamp)} UTC` : "—",
    });
  }

  for (const row of enrollmentRows) {
    const code = row.courseCode ?? "COURSE";
    items.push({
      id: `enr-${row.id}`,
      category: "Enrollment",
      action: "Course Registered",
      details: `Enrolled in ${row.courseName ?? code} (${row.enrollmentStatus ?? "Ongoing"}).`,
      affectedItem: code,
      status: row.enrollmentStatus === "Completed" ? "completed" : "active",
      timestampMs: row.enrollmentDate
        ? new Date(row.enrollmentDate).getTime()
        : 0,
      dateLabel: formatLedgerDate(row.enrollmentDate),
      timeLabel: row.enrollmentDate
        ? `${formatLedgerTime(row.enrollmentDate)} UTC`
        : "—",
    });
  }

  for (const row of deviceRows) {
    const shortUuid =
      row.uuid.length > 13 ? `${row.uuid.slice(0, 8)}…${row.uuid.slice(-4)}` : row.uuid;
    items.push({
      id: `dev-${row.id}`,
      category: "Device",
      action: "Device Authorized",
      details: `Paired ${row.type ?? "hardware"} device for BLE classroom verification.`,
      affectedItem: shortUuid,
      status: row.status,
      timestampMs: row.authorizedAt ? new Date(row.authorizedAt).getTime() : 0,
      dateLabel: formatLedgerDate(row.authorizedAt),
      timeLabel: row.authorizedAt
        ? `${formatLedgerTime(row.authorizedAt)} UTC`
        : "—",
    });
  }

  items.sort((a, b) => b.timestampMs - a.timestampMs);

  return <ActivitiesClient initialActivities={items} />;
}
