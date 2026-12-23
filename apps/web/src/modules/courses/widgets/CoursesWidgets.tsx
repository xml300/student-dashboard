import { ArrowUpRight, BookOpen } from "lucide-react";
import Link from "@/components/Link";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { Slot } from "@/hooks/useSlots";
import {
  EmptyState,
  KpiTile,
  StatusBadge,
} from "@/components/CivicPrimitives";
import StaffCourseClaimPanel, {
  type ClaimableCourseItem,
} from "@/modules/courses/components/StaffCourseClaimPanel";

interface StudentCoursesSummary {
  enrolledCourses: Array<{
    code: string;
    name: string;
    desc: string;
    unit: number;
    semester: number;
    status: string;
  }>;
}

interface AdminCoursesOverview {
  scope: "admin" | "staff";
  totalCourses?: number;
  assignedCoursesCount?: number;
  enrolledStudentsCount?: number;
  courses: Array<{
    code: string;
    name: string;
    unit: number;
    semester: number;
    status: string;
    enrolledCount: number;
  }>;
  claimableCourses?: ClaimableCourseItem[];
}

export function StudentCoursesKpiWidget() {
  const { data, loading } = useApi<StudentCoursesSummary>(
    () => api.get<StudentCoursesSummary>("courses/student/summary"),
    []
  );

  if (loading) {
    return (
      <div className="border-border p-3 sm:p-4 lg:p-5 space-y-2.5">
        <div className="h-3.5 w-24 rounded-[4px] bg-surface-muted animate-pulse" />
        <div className="h-8 w-14 rounded-[4px] bg-surface-muted animate-pulse" />
        <div className="h-3 w-28 rounded-[4px] bg-surface-muted animate-pulse" />
      </div>
    );
  }

  const count = data?.enrolledCourses.length ?? 0;

  return (
    <KpiTile
      label="Enrolled Courses"
      value={data ? count : "—"}
      context={data ? "Current term enrollments" : "Unavailable"}
      icon={<BookOpen className="h-4 w-4" />}
      href="/courses"
    />
  );
}

export function StudentDashboardCoursesSection() {
  const { data, loading } = useApi<StudentCoursesSummary>(
    () => api.get<StudentCoursesSummary>("courses/student/summary"),
    []
  );

  if (loading) {
    return (
      <div className="h-40 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  const courses = data?.enrolledCourses ?? [];

  return (
    <section className="ledger-surface overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-surface-muted/50 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-medium text-foreground">
            My Courses
          </h2>
          <p className="text-xs text-muted-foreground">
            Your enrolled academic courses for this term.
          </p>
        </div>
        <Link
          href="/courses"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap shrink-0"
        >
          <span>View all</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {courses.length === 0 ? (
        <div className="p-6">
          <EmptyState
            compact
            icon={<BookOpen className="h-5 w-5" />}
            title="No courses enrolled yet"
            description="Browse the course catalog to enroll."
          />
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {courses.slice(0, 6).map((course) => (
            <li
              key={course.code}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-muted/40 ledger-motion"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono-tabular text-xs font-medium text-primary">
                    {course.code}
                  </span>
                  <StatusBadge status={course.status} size="sm" />
                </div>
                <Link
                  href={`/courses/${encodeURIComponent(course.code)}`}
                  className="text-sm font-medium text-foreground hover:text-primary block truncate"
                >
                  {course.name}
                </Link>
              </div>
              <div className="w-full sm:w-56 shrink-0">
                <Slot
                  name="courses.student.cardMeta"
                  context={{ courseId: course.code, courseStatus: course.status }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function StudentProfileCoursesStat() {
  const { data, loading } = useApi<StudentCoursesSummary>(
    () => api.get<StudentCoursesSummary>("courses/student/summary"),
    []
  );

  if (loading) {
    return (
      <div className="border-border p-3 sm:p-4 lg:p-5 space-y-2.5">
        <div className="h-3.5 w-24 rounded-[4px] bg-surface-muted animate-pulse" />
        <div className="h-8 w-14 rounded-[4px] bg-surface-muted animate-pulse" />
      </div>
    );
  }

  return (
    <KpiTile
      label="Enrolled Courses"
      value={data ? data.enrolledCourses.length : "—"}
      icon={<BookOpen className="h-4 w-4" />}
      href="/courses"
    />
  );
}

export function AdminOverviewCoursesKpi({ isAdmin }: { isAdmin: boolean }) {
  const { data, loading, error } = useApi<AdminCoursesOverview>(
    () => api.get<AdminCoursesOverview>("admin/courses/overview"),
    []
  );

  if (loading) {
    return (
      <div className="border-border p-3 sm:p-4 lg:p-5 space-y-2.5">
        <div className="h-3.5 w-24 rounded-[4px] bg-surface-muted animate-pulse" />
        <div className="h-8 w-14 rounded-[4px] bg-surface-muted animate-pulse" />
        <div className="h-3 w-28 rounded-[4px] bg-surface-muted animate-pulse" />
      </div>
    );
  }

  const count = isAdmin
    ? (data?.totalCourses ?? 0)
    : (data?.assignedCoursesCount ?? 0);

  return (
    <KpiTile
      label={isAdmin ? "Total Courses" : "Assigned Courses"}
      value={data ? count : "—"}
      context={
        error || !data
          ? "Unavailable"
          : isAdmin
            ? "Active campus catalog"
            : "Your teaching load"
      }
      icon={<BookOpen className="h-4 w-4" />}
      href="/admin/courses"
    />
  );
}

export function AdminOverviewCoursesPanel({ isAdmin }: { isAdmin: boolean }) {
  const { data, loading, error, refetch } = useApi<AdminCoursesOverview>(
    () => api.get<AdminCoursesOverview>("admin/courses/overview"),
    []
  );

  if (loading) {
    return (
      <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  if (error || !data) {
    return (
      <EmptyState
        compact
        icon={<BookOpen className="h-5 w-5" />}
        title="Unable to load course oversight"
        description={error || "Course overview data is currently unavailable."}
        action={
          <button
            type="button"
            onClick={() => void refetch()}
            className="btn-secondary min-h-[40px] text-xs"
          >
            Retry
          </button>
        }
      />
    );
  }

  if (!isAdmin && data.courses.length === 0 && data.claimableCourses) {
    return (
      <StaffCourseClaimPanel
        courses={data.claimableCourses}
        canSelfAssign={true}
      />
    );
  }

  return (
    <section className="ledger-surface overflow-hidden">
      <div className="px-5 py-4 border-b border-border bg-surface-muted/50 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-medium text-foreground">
            {isAdmin ? "Course Oversight" : "My Assigned Courses"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isAdmin
              ? "Active courses across the campus registry."
              : "Courses currently assigned to your teaching load."}
          </p>
        </div>
        <Link
          href="/admin/courses"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <span>View all</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {data.courses.length === 0 ? (
        <div className="p-6">
          <EmptyState
            compact
            icon={<BookOpen className="h-5 w-5" />}
            title="No courses available"
            description="Courses will appear here once added to the catalog."
          />
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {data.courses.slice(0, 8).map((c) => (
            <li
              key={c.code}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-muted/40 ledger-motion"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono-tabular text-xs font-medium text-primary">
                    {c.code}
                  </span>
                  <StatusBadge status={c.status} size="sm" />
                  <span className="font-mono-tabular text-[11px] text-muted-foreground">
                    {c.enrolledCount} enrolled · Sem {c.semester}
                  </span>
                </div>
                <Link
                  href={`/admin/courses/${encodeURIComponent(c.code)}`}
                  className="text-sm font-medium text-foreground hover:text-primary block truncate mt-0.5"
                >
                  {c.name}
                </Link>
              </div>
              <Slot
                name="courses.admin.list.cardMeta"
                context={{ courseId: c.code, layout: "table" }}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AdminProfileCoursesStat({ isAdmin }: { isAdmin: boolean }) {
  const { data, loading } = useApi<AdminCoursesOverview>(
    () => api.get<AdminCoursesOverview>("admin/courses/overview"),
    []
  );

  if (loading) {
    return (
      <div className="border-border p-3 sm:p-4 lg:p-5 space-y-2.5">
        <div className="h-3.5 w-24 rounded-[4px] bg-surface-muted animate-pulse" />
        <div className="h-8 w-14 rounded-[4px] bg-surface-muted animate-pulse" />
      </div>
    );
  }

  const count = isAdmin
    ? (data?.totalCourses ?? 0)
    : (data?.assignedCoursesCount ?? 0);

  return (
    <KpiTile
      label={isAdmin ? "Campus Courses" : "Assigned Courses"}
      value={data ? count : "—"}
      icon={<BookOpen className="h-4 w-4" />}
      href="/admin/courses"
    />
  );
}
