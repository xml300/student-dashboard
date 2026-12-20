import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/data/db";
import {
  attendanceRecords,
  courses,
  lectureSessions,
  studentEnrollments,
} from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "drizzle-orm";
import type { SessionStripCell } from "@/components/CivicPrimitives";
import { deriveSessionStatus, formatLedgerDate } from "../_lib/format";
import CoursesClient, {
  type CatalogCourseItem,
  type StudentCourseCardItem,
} from "./CoursesClient";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const user = await getCurrentUser();
  const studentId = user?.studentId;

  const allCourseRows = await db
    .select({
      code: courses.code,
      name: courses.name,
      desc: courses.desc,
      unit: courses.unit,
      semester: courses.semester,
      status: courses.status,
    })
    .from(courses)
    .orderBy(courses.code);

  const catalogCourses: CatalogCourseItem[] = allCourseRows.map((c) => ({
    id: c.code,
    name: c.name,
    semester: c.semester,
    credits: c.unit,
    description: c.desc,
    status: c.status,
  }));

  if (!studentId) {
    return (
      <CoursesClient initialEnrolled={[]} catalogCourses={catalogCourses} />
    );
  }

  const enrolledRows = await db
    .select({
      code: courses.code,
      name: courses.name,
      desc: courses.desc,
      unit: courses.unit,
      semester: courses.semester,
      status: courses.status,
    })
    .from(studentEnrollments)
    .innerJoin(courses, eq(studentEnrollments.courseCode, courses.code))
    .where(eq(studentEnrollments.studentId, studentId))
    .orderBy(courses.code);

  const enrolledCodes = enrolledRows.map((c) => c.code);

  const [studentCounts, sessionsRows, myRecords] =
    enrolledCodes.length > 0
      ? await Promise.all([
          db
            .select({
              courseCode: studentEnrollments.courseCode,
              students: sql<number>`count(distinct ${studentEnrollments.studentId})::int`,
            })
            .from(studentEnrollments)
            .where(inArray(studentEnrollments.courseCode, enrolledCodes))
            .groupBy(studentEnrollments.courseCode),
          db
            .select({
              id: lectureSessions.id,
              courseCode: lectureSessions.courseCode,
              startedAt: lectureSessions.startedAt,
              endedAt: lectureSessions.endedAt,
              duration: lectureSessions.duration,
              status: lectureSessions.status,
            })
            .from(lectureSessions)
            .where(inArray(lectureSessions.courseCode, enrolledCodes))
            .orderBy(desc(lectureSessions.startedAt)),
          db
            .select({
              sessionId: attendanceRecords.sessionId,
              record: attendanceRecords.record,
            })
            .from(attendanceRecords)
            .innerJoin(
              lectureSessions,
              eq(attendanceRecords.sessionId, lectureSessions.id)
            )
            .where(
              and(
                eq(attendanceRecords.studentId, studentId),
                inArray(lectureSessions.courseCode, enrolledCodes)
              )
            ),
        ])
      : [[], [], []];

  const countMap = new Map(
    studentCounts.map((r) => [r.courseCode ?? "", Number(r.students ?? 0)])
  );
  const recordBySession = new Map<number, number>();
  for (const r of myRecords) {
    if (r.sessionId !== null) recordBySession.set(r.sessionId, r.record);
  }

  const nowMs = Date.now();
  const activeSessionMap = new Map<string, number>();
  const sessionsByCourse = new Map<string, typeof sessionsRows>();

  for (const s of [...sessionsRows].reverse()) {
    if (!s.courseCode) continue;
    const list = sessionsByCourse.get(s.courseCode) ?? [];
    list.push(s);
    sessionsByCourse.set(s.courseCode, list);
  }

  for (const s of sessionsRows) {
    if (!s.courseCode || activeSessionMap.has(s.courseCode)) continue;
    if (
      deriveSessionStatus(s.startedAt, s.endedAt, s.duration, s.status, nowMs) ===
      "live"
    ) {
      activeSessionMap.set(s.courseCode, s.id);
    }
  }

  const initialEnrolled: StudentCourseCardItem[] = enrolledRows.map((c) => {
    const cSessions = sessionsByCourse.get(c.code) ?? [];
    const sessionCells: SessionStripCell[] = cSessions.map((s) => {
      const rec = recordBySession.get(s.id);
      const sStatus = deriveSessionStatus(
        s.startedAt,
        s.endedAt,
        s.duration,
        s.status,
        nowMs
      );
      return {
        id: s.id,
        status:
          rec === 1
            ? "present"
            : rec === 0
              ? "absent"
              : sStatus === "scheduled" || sStatus === "live"
                ? "upcoming"
                : "absent",
        label: formatLedgerDate(s.startedAt),
      };
    });

    const total = cSessions.filter((s) => recordBySession.has(s.id)).length;
    const present = cSessions.filter(
      (s) => recordBySession.get(s.id) === 1
    ).length;
    const pct = total > 0 ? Math.round((present / total) * 100) : 0;
    const activeId = activeSessionMap.get(c.code) ?? null;

    return {
      id: c.code,
      name: c.name,
      description: c.desc,
      credits: c.unit,
      semester: c.semester,
      status: c.status,
      students: countMap.get(c.code) ?? 0,
      attended: present,
      totalRecords: total,
      attendancePercent: pct,
      activeSessionId: activeId,
      sessionCells,
    };
  });

  return (
    <CoursesClient
      initialEnrolled={initialEnrolled}
      catalogCourses={catalogCourses}
    />
  );
}
