import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/data/db";
import {
  courses,
  courseAssignments,
  users,
  studentEnrollments,
  lectureSessions,
  attendanceRecords,
} from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { EmptyState } from "@/components/CivicPrimitives";
import CourseClient, { ManagedCourseItem } from "./CourseClient";
import type { Coursex } from "@/types/data";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Authentication Required"
        description="Please sign in with a faculty or administrator account to access courses."
        action={
          <Link href="/login" className="btn-primary">
            Sign in
          </Link>
        }
      />
    );
  }

  const isAdmin = user.roleId === UserRole.ADMIN;
  const lecturerAssigneeId = user.lecturerId ?? user.id;

  const [allCourseRows, assignmentRows, enrollmentRows, sessionRows, recordRows] =
    await Promise.all([
      db.select().from(courses),
      db
        .select({
          courseCode: courseAssignments.courseCode,
          assigneeId: courseAssignments.assigneeId,
          lecturerName: users.username,
        })
        .from(courseAssignments)
        .leftJoin(users, eq(courseAssignments.assigneeId, users.id)),
      db
        .select({
          courseCode: studentEnrollments.courseCode,
          studentId: studentEnrollments.studentId,
        })
        .from(studentEnrollments),
      db
        .select({
          id: lectureSessions.id,
          courseCode: lectureSessions.courseCode,
        })
        .from(lectureSessions),
      db
        .select({
          sessionId: attendanceRecords.sessionId,
          record: attendanceRecords.record,
        })
        .from(attendanceRecords),
    ]);

  // Build lookup maps
  const lecturersByCourse = new Map<string, string[]>();
  const assignedCourseCodesForLecturer = new Set<string>();
  for (const row of assignmentRows) {
    if (!row.courseCode) continue;
    const list = lecturersByCourse.get(row.courseCode) ?? [];
    if (row.lecturerName && !list.includes(row.lecturerName)) {
      list.push(row.lecturerName);
    }
    lecturersByCourse.set(row.courseCode, list);
    if (!isAdmin && row.assigneeId === lecturerAssigneeId) {
      assignedCourseCodesForLecturer.add(row.courseCode);
    }
  }

  const enrollmentCountByCourse = new Map<string, number>();
  for (const row of enrollmentRows) {
    if (!row.courseCode) continue;
    enrollmentCountByCourse.set(
      row.courseCode,
      (enrollmentCountByCourse.get(row.courseCode) ?? 0) + 1
    );
  }

  const sessionIdsByCourse = new Map<string, Set<number>>();
  const courseBySessionId = new Map<number, string>();
  for (const row of sessionRows) {
    if (!row.courseCode) continue;
    const set = sessionIdsByCourse.get(row.courseCode) ?? new Set<number>();
    set.add(row.id);
    sessionIdsByCourse.set(row.courseCode, set);
    courseBySessionId.set(row.id, row.courseCode);
  }

  const attendanceAggByCourse = new Map<string, { present: number; total: number }>();
  for (const row of recordRows) {
    if (row.sessionId == null) continue;
    const code = courseBySessionId.get(row.sessionId);
    if (!code) continue;
    const agg = attendanceAggByCourse.get(code) ?? { present: 0, total: 0 };
    agg.total += 1;
    if (row.record === 1) agg.present += 1;
    attendanceAggByCourse.set(code, agg);
  }

  const formatCourse = (c: (typeof allCourseRows)[number]): ManagedCourseItem => {
    const studentsCount = enrollmentCountByCourse.get(c.code) ?? 0;
    const sessionsCount = sessionIdsByCourse.get(c.code)?.size ?? 0;
    const agg = attendanceAggByCourse.get(c.code);
    const rate = agg && agg.total > 0 ? Math.round((agg.present / agg.total) * 100) : null;
    const lecturers = lecturersByCourse.get(c.code) ?? [];

    return {
      id: c.code,
      title: c.code,
      name: c.name,
      description: c.desc,
      credits: c.unit,
      semester: c.semester,
      status: c.status,
      students: studentsCount,
      sessions: sessionsCount,
      attendanceRate: rate,
      lecturerName: lecturers.length > 0 ? lecturers.join(", ") : "Unassigned",
    };
  };

  // Avoid unused import lint warning if Drizzle inArray is not needed directly
  void inArray;

  const visibleCourses = (
    isAdmin
      ? allCourseRows
      : allCourseRows.filter((c) => assignedCourseCodesForLecturer.has(c.code))
  )
    .map(formatCourse)
    .sort((a, b) => a.id.localeCompare(b.id));

  const availableCourses: Coursex[] = allCourseRows
    .map((c) => ({
      id: c.code,
      title: c.code,
      name: c.name,
      description: c.desc,
      credits: c.unit,
      semester: c.semester,
      status: c.status,
      students: enrollmentCountByCourse.get(c.code) ?? 0,
      attendanceRate: null,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  return (
    <CourseClient
      courses={visibleCourses}
      availableCourses={availableCourses}
      isAdmin={isAdmin}
    />
  );
}
