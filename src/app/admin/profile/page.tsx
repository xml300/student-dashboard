import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { EmptyState } from "@/components/CivicPrimitives";
import LecturerProfileClient, { ProfilePayload } from "./LecturerProfileClient";
import {
  getAdminProfileStats,
  getLecturerProfileStats,
} from "@/data/queries/profile";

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

  const displayName = sessionUser.name || (isAdmin ? "admin" : "faculty");
  const joinDate = sessionUser.createdAt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  if (isAdmin) {
    const {
      allCourses,
      allStudents,
      allDevices,
      recentSessionRows,
      allRecords,
      allEnrollments,
    } = await getAdminProfileStats();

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
    const {
      assignedRows,
      myDevices,
      sessionRows,
      enrollmentRows,
      recordRows,
    } = await getLecturerProfileStats(sessionUser.id, lecturerAssigneeId);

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
