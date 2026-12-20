import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/data/db";
import {
  users,
  courses,
  courseAssignments,
  lectureSessions,
  studentEnrollments,
  students,
  authorizedDevices,
  attendanceRecords,
} from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { EmptyState } from "@/components/CivicPrimitives";
import LecturerProfileClient, { ProfilePayload } from "./LecturerProfileClient";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Authentication Required"
        description="Please sign in to view your account profile."
        action={
          <Link href="/login" className="btn-primary min-h-[44px]">
            Sign in
          </Link>
        }
      />
    );
  }

  const isAdmin = sessionUser.roleId === UserRole.ADMIN;

  const [dbUser] = await db
    .select({
      id: users.id,
      username: users.username,
      roleId: users.roleId,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, sessionUser.id))
    .limit(1);

  const displayName = dbUser?.username || sessionUser.name || (isAdmin ? "admin" : "faculty");
  const joinDate = dbUser?.createdAt
    ? dbUser.createdAt.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

  if (isAdmin) {
    const [allCourses, allStudents, allDevices, recentSessionRows, allRecords, allEnrollments] =
      await Promise.all([
        db.select().from(courses),
        db.select({ id: students.id }).from(students),
        db.select({ id: authorizedDevices.id }).from(authorizedDevices),
        db
          .select({
            id: lectureSessions.id,
            courseCode: lectureSessions.courseCode,
            startedAt: lectureSessions.startedAt,
            courseName: courses.name,
          })
          .from(lectureSessions)
          .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
          .orderBy(desc(lectureSessions.startedAt))
          .limit(6),
        db.select({ sessionId: attendanceRecords.sessionId, record: attendanceRecords.record }).from(attendanceRecords),
        db.select({ courseCode: studentEnrollments.courseCode }).from(studentEnrollments),
      ]);

    const enrolledByCourse = new Map<string, number>();
    for (const e of allEnrollments) {
      if (!e.courseCode) continue;
      enrolledByCourse.set(e.courseCode, (enrolledByCourse.get(e.courseCode) ?? 0) + 1);
    }

    const presentBySession = new Map<number, number>();
    for (const r of allRecords) {
      if (r.sessionId != null && r.record === 1) {
        presentBySession.set(r.sessionId, (presentBySession.get(r.sessionId) ?? 0) + 1);
      }
    }

    const payload: ProfilePayload = {
      id: sessionUser.id,
      name: displayName,
      email: sessionUser.email || "",
      roleId: sessionUser.roleId,
      isAdmin: true,
      department: "Academic Registry & Operations",
      joinDate,
      primaryCount: allCourses.length,
      secondaryCount: allStudents.length,
      devicesCount: allDevices.length,
      courses: allCourses.slice(0, 6).map((c) => ({
        code: c.code,
        name: c.name,
        status: c.status,
      })),
      recentSessions: recentSessionRows.map((s) => {
        const total = (s.courseCode && enrolledByCourse.get(s.courseCode)) || 0;
        const attendees = presentBySession.get(s.id) ?? 0;
        return {
          id: s.id,
          courseCode: s.courseCode || "",
          courseName: s.courseName || s.courseCode || "Lecture",
          date: s.startedAt
            ? s.startedAt.toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })
            : "N/A",
          attendees,
          totalStudents: total,
          ratePct: total > 0 ? Math.round((attendees / total) * 100) : 0,
        };
      }),
    };

    return <LecturerProfileClient profile={payload} />;
  }

  // Lecturer / Staff profile scoped to their assigned courses & devices
  const lecturerAssigneeId = sessionUser.lecturerId ?? sessionUser.id;
  const assignedRows = await db
    .select({
      code: courses.code,
      name: courses.name,
      status: courses.status,
    })
    .from(courses)
    .innerJoin(courseAssignments, eq(courseAssignments.courseCode, courses.code))
    .where(eq(courseAssignments.assigneeId, lecturerAssigneeId));

  const courseCodes = assignedRows.map((c) => c.code);
  const [myDevices, sessionRows, enrollmentRows] = await Promise.all([
    db
      .select({ id: authorizedDevices.id })
      .from(authorizedDevices)
      .where(eq(authorizedDevices.userId, sessionUser.id)),
    courseCodes.length > 0
      ? db
          .select({
            id: lectureSessions.id,
            courseCode: lectureSessions.courseCode,
            startedAt: lectureSessions.startedAt,
          })
          .from(lectureSessions)
          .where(inArray(lectureSessions.courseCode, courseCodes))
          .orderBy(desc(lectureSessions.startedAt))
          .limit(6)
      : Promise.resolve([]),
    courseCodes.length > 0
      ? db
          .select({ courseCode: studentEnrollments.courseCode })
          .from(studentEnrollments)
          .where(inArray(studentEnrollments.courseCode, courseCodes))
      : Promise.resolve([]),
  ]);

  const sessionIds = sessionRows.map((s) => s.id);
  const recordRows =
    sessionIds.length > 0
      ? await db
          .select({ sessionId: attendanceRecords.sessionId, record: attendanceRecords.record })
          .from(attendanceRecords)
          .where(inArray(attendanceRecords.sessionId, sessionIds))
      : [];

  const enrolledByCourse = new Map<string, number>();
  for (const e of enrollmentRows) {
    if (!e.courseCode) continue;
    enrolledByCourse.set(e.courseCode, (enrolledByCourse.get(e.courseCode) ?? 0) + 1);
  }

  const presentBySession = new Map<number, number>();
  for (const r of recordRows) {
    if (r.sessionId != null && r.record === 1) {
      presentBySession.set(r.sessionId, (presentBySession.get(r.sessionId) ?? 0) + 1);
    }
  }

  const courseNameMap = new Map(assignedRows.map((c) => [c.code, c.name]));

  const payload: ProfilePayload = {
    id: sessionUser.id,
    name: displayName,
    email: sessionUser.email || "",
    roleId: sessionUser.roleId,
    isAdmin: false,
    department: "Faculty / Teaching Staff",
    joinDate,
    primaryCount: assignedRows.length,
    secondaryCount: enrollmentRows.length,
    devicesCount: myDevices.length,
    courses: assignedRows,
    recentSessions: sessionRows.map((s) => {
      const total = (s.courseCode && enrolledByCourse.get(s.courseCode)) || 0;
      const attendees = presentBySession.get(s.id) ?? 0;
      return {
        id: s.id,
        courseCode: s.courseCode || "",
        courseName: (s.courseCode && courseNameMap.get(s.courseCode)) || s.courseCode || "Lecture",
        date: s.startedAt
          ? s.startedAt.toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            })
          : "N/A",
        attendees,
        totalStudents: total,
        ratePct: total > 0 ? Math.round((attendees / total) * 100) : 0,
      };
    }),
  };

  return <LecturerProfileClient profile={payload} />;
}
