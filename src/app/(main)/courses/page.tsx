import { and, countDistinct, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/data/db";
import {
  attendanceRecords,
  courses,
  lectureSessions,
  studentEnrollments,
} from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import type { SessionStripCell } from "@/components/CivicPrimitives";
import { deriveSessionStatus, formatLedgerDate } from "../_lib/format";
import CoursesClient, {
  type CatalogCourseItem,
  type StudentCourseCardItem,
} from "./CoursesClient";
import { Courses } from "@/data/models/courses";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const user = await getCurrentUser();
  const studentId = user?.studentId;

  const allCourses = await Courses.get();

  const catalogCourses: CatalogCourseItem[] = allCourses.map((c) => ({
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

  const enrolledCourses = await Courses.getByStudentId(studentId);
  const enrolledCodes = enrolledCourses.map((c) => c.code);

  const [studentCounts, sessionsRows, myRecords] =
    enrolledCodes.length > 0
      ? await Promise.all([
          db
            .select({
              courseCode: studentEnrollments.courseCode,
              students: countDistinct(studentEnrollments.studentId),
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

  const countMap = new Map(studentCounts.map((r) => [r.courseCode, r.students]));
  const recordBySession = new Map<number, number>();
  for (const r of myRecords) {
    recordBySession.set(r.sessionId, r.record);
  }

  const nowMs = Date.now();
  const activeSessionMap = new Map<string, number>();
  const sessionsByCourse = new Map<string, typeof sessionsRows>();

  for (const s of sessionsRows) {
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

  const initialEnrolled: StudentCourseCardItem[] = enrolledCourses.map((c) => {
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
