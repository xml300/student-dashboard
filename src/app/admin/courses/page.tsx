import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { EmptyState } from "@/components/CivicPrimitives";
import CourseClient, { ManagedCourseItem } from "./CourseClient";
import type { Coursex } from "@/types/data";
import { Courses } from "@/data/models/courses";
import { getCoursesEnrollmentCount } from "@/data/queries";
import {
  getCourseAssignmentsByCodes,
  getCourseAttendanceAggregates,
  getCourseSessionCounts,
} from "@/data/queries/course";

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
  const allCourses = await (isAdmin ? Courses.get() : Courses.getByLecturerId(user.id));
  const courseCodes = allCourses.map((c) => c.code);

  const [assignmentRows, enrollmentCounts, sessionCounts, attendanceAggs] =
    await Promise.all([
      getCourseAssignmentsByCodes(courseCodes),
      getCoursesEnrollmentCount(courseCodes),
      getCourseSessionCounts(courseCodes),
      getCourseAttendanceAggregates(courseCodes),
    ]);

  // Build lookup maps
  const lecturersByCourse = new Map<string, string[]>();
  for (const row of assignmentRows) {
    if (!row.courseCode) continue;
    const list = lecturersByCourse.get(row.courseCode) ?? [];
    if (row.lecturerName && !list.includes(row.lecturerName)) {
      list.push(row.lecturerName);
    }
    lecturersByCourse.set(row.courseCode, list);
  }

  const enrollmentCountByCourse = new Map<string, number>();
  for (const row of enrollmentCounts) {
    if (!row.courseCode) continue;
    enrollmentCountByCourse.set(row.courseCode, Number(row.students));
  }

  const sessionCountByCourse = new Map<string, number>();
  for (const row of sessionCounts) {
    if (!row.courseCode) continue;
    sessionCountByCourse.set(row.courseCode, Number(row.sessions));
  }

  const attendanceAggByCourse = new Map<string, { present: number; total: number }>();
  for (const row of attendanceAggs) {
    if (!row.courseCode) continue;
    attendanceAggByCourse.set(row.courseCode, {
      present: Number(row.present),
      total: Number(row.total),
    });
  }

  const formatCourse = (c: (typeof allCourses)[number]): ManagedCourseItem => {
    const studentsCount = enrollmentCountByCourse.get(c.code) ?? 0;
    const sessionsCount = sessionCountByCourse.get(c.code) ?? 0;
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
      lecturers: lecturers.length > 0 ? lecturers : [],
    };
  };

  const visibleCourses = allCourses
    .map(formatCourse)
    .sort((a, b) => a.id.localeCompare(b.id));

  const availableCourses: Coursex[] = allCourses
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
