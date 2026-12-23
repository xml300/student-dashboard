import { useMemo, useState } from "react";
import Link from "@/components/Link";
import {
  ArrowRight,
  BookOpen,
  Download,
  LayoutGrid,
  List,
  Plus,
  Search,
  Users,
} from "lucide-react";
import {
  UserRole,
  type AdminCoursePostResponse,
  type CourseItem,
  type CourseSubmit,
  type Coursex,
} from "@attendiq/shared";
import { api } from "@/lib/api";
import { logger } from "@/lib/logger";
import { useAuth } from "@/hooks/useAuth";
import { useApi } from "@/hooks/useApi";
import { Slot, useSlotRegistry } from "@/hooks/useSlots";
import { exportToCsv } from "@/utils/export";
import {
  EmptyState,
  KpiSlotStrip,
  KpiTile,
  SectionHeader,
  StatusBadge,
} from "@/components/CivicPrimitives";
import AddCourseModal from "@/modules/courses/components/AddCourseModal";

interface ManagedCourse {
  id: string;
  name: string;
  description: string;
  credits: number;
  semester: number;
  status: string;
  students: number;
}

function normStatus(status?: string | null): string {
  return (status ?? "").trim().toLowerCase();
}

export default function AdminCoursesPage() {
  const { user } = useAuth();
  const isAdmin = user?.roleId === UserRole.ADMIN;
  const { adminCourseExportColumns } = useSlotRegistry();

  const { data, loading, error, refetch } = useApi<{
    assigned: CourseItem[];
    catalog: CourseItem[];
  }>(async () => {
    const [assigned, catalog] = await Promise.all([
      api.get<CourseItem[]>("admin/courses"),
      api.get<CourseItem[]>("courses"),
    ]);
    return { assigned, catalog };
  }, []);

  const [activeTab, setActiveTab] = useState<"all" | "active" | "archived">(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const courseList: ManagedCourse[] = useMemo(
    () =>
      (data?.assigned ?? []).map((c) => ({
        id: c.code,
        name: c.name,
        description: c.desc,
        credits: c.unit,
        semester: c.semester,
        status: c.status,
        students: 0,
      })),
    [data?.assigned]
  );

  const availableCourses: Coursex[] = useMemo(
    () =>
      (data?.catalog ?? []).map((c) => ({
        id: c.code,
        title: c.name,
        name: c.name,
        description: c.desc,
        credits: c.unit,
        semester: c.semester,
        status: c.status,
        students: 0,
        attendanceRate: null,
      })),
    [data?.catalog]
  );

  const counts = useMemo(
    () => ({
      all: courseList.length,
      active: courseList.filter((c) => normStatus(c.status) === "active")
        .length,
      archived: courseList.filter((c) => normStatus(c.status) === "archived")
        .length,
    }),
    [courseList]
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courseList.filter((course) => {
      const statusNorm = normStatus(course.status);
      const tabMatch =
        activeTab === "all" ||
        (activeTab === "active" && statusNorm === "active") ||
        (activeTab === "archived" && statusNorm === "archived");
      const queryMatch =
        !q ||
        course.name.toLowerCase().includes(q) ||
        course.id.toLowerCase().includes(q) ||
        course.description.toLowerCase().includes(q);
      return tabMatch && queryMatch;
    });
  }, [courseList, activeTab, searchQuery]);

  const courseIds = useMemo(() => courseList.map((c) => c.id), [courseList]);

  const handleExportCatalog = async () => {
    const baseHeaders = [
      "Course Code",
      "Course Name",
      "Credits",
      "Semester",
      "Status",
    ];
    const extraResolved = await Promise.all(
      adminCourseExportColumns.map(async (col) => ({
        headers: col.headers,
        map: await col.resolveRows(courseIds),
      }))
    );
    const headers = [
      ...baseHeaders,
      ...extraResolved.flatMap((e) => e.headers),
    ];
    const rows = courseList.map((c) => [
      c.id,
      c.name,
      c.credits,
      c.semester,
      c.status,
      ...extraResolved.flatMap((e) => e.map[c.id] ?? e.headers.map(() => "—")),
    ]);
    exportToCsv({
      filename: "campus_course_catalog",
      headers,
      rows,
    });
    setFeedback({
      type: "success",
      text: `Exported ${courseList.length} courses to CSV.`,
    });
  };

  const handleAddCourse = async (course: CourseSubmit) => {
    setFeedback(null);
    try {
      const payload = {
        code: course.courseCode,
        name: course.courseName,
        desc: course.courseDesc,
        unit: Number(course.courseUnit),
        semester: Number(course.semester),
        status: course.status || "Active",
      };
      const saved = await api.post<AdminCoursePostResponse>(
        "/admin/courses",
        payload
      );
      setModalOpen(false);
      setFeedback({
        type: "success",
        text: `Course ${saved.course.code} added successfully.`,
      });
      await refetch();
    } catch (err) {
      logger.error("Failed to add course", { err });
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to add course.",
      });
      throw err;
    }
  };

  const handleSelectCourse = async (courseId: string) => {
    setFeedback(null);
    try {
      await api.post("/admin/courses/assign", { courseId });
      setModalOpen(false);
      setFeedback({ type: "success", text: `Course ${courseId} assigned.` });
      await refetch();
    } catch (err) {
      logger.error("Failed to assign course", { err, courseId });
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to assign course.",
      });
      throw err;
    }
  };

  return (
    <>
      <div className="space-y-6">
        <SectionHeader
          headingLevel="h1"
          bordered
          eyebrow={
            isAdmin
              ? "Campus Admin · Academic Registry"
              : "Staff Portal · Teaching Load"
          }
          title={isAdmin ? "Campus Course Catalog" : "My Courses"}
          subtitle={
            isAdmin
              ? "Oversee university courses, faculty assignments, and student enrollments."
              : "Manage your assigned courses and inspect student rosters."
          }
          actions={
            !loading && !error && data ? (
              isAdmin ? (
                <button
                  type="button"
                  onClick={() => void handleExportCatalog()}
                  disabled={courseList.length === 0}
                  className="btn-secondary min-h-[44px] disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Export Catalog CSV
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="btn-primary min-h-[44px] cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add / Assign Course
                </button>
              )
            ) : undefined
          }
        />

        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-24 rounded-[8px] border border-border bg-surface animate-pulse"
                />
              ))}
            </div>
            <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
          </div>
        ) : error || !data ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title="Unable to load courses"
            description={error || "Course catalog data could not be loaded."}
            action={
              <button
                type="button"
                onClick={() => void refetch()}
                className="btn-secondary min-h-[44px]"
              >
                Retry
              </button>
            }
          />
        ) : (
          <>

        {feedback && (
          <div
            role="status"
            className={`rounded-[6px] border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
              feedback.type === "success"
                ? "bg-status-present-soft border-status-present/25 text-status-present"
                : "bg-status-absent-soft border-status-absent/25 text-status-absent"
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <KpiSlotStrip>
          <KpiTile
            label={isAdmin ? "Campus Courses" : "Assigned Courses"}
            value={courseList.length}
            context={`${counts.active} active · ${counts.archived} archived`}
            icon={<BookOpen className="h-4 w-4" />}
          />
          <KpiTile
            label="Active Terms"
            value={new Set(courseList.map((c) => c.semester)).size}
            context="Distinct semesters listed"
            icon={<Users className="h-4 w-4" />}
          />
          <Slot
            name="courses.admin.list.kpis"
            context={{ courseIds, isAdmin }}
          />
        </KpiSlotStrip>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search courses by code or name…"
              className="admin-input pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-[6px] border border-border bg-surface p-1">
              {(["all", "active", "archived"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`min-h-[36px] px-3 rounded-[4px] text-xs font-medium capitalize ledger-motion cursor-pointer ${
                    activeTab === tab
                      ? "bg-primary-soft text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab} ({counts[tab]})
                </button>
              ))}
            </div>

            <div className="inline-flex items-center rounded-[6px] border border-border bg-surface p-1">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                className={`h-9 w-9 inline-flex items-center justify-center rounded-[4px] cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-primary-soft text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                className={`h-9 w-9 inline-flex items-center justify-center rounded-[4px] cursor-pointer ${
                  viewMode === "table"
                    ? "bg-primary-soft text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {filteredCourses.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title="No courses found"
            description="Adjust your filters or add a new course to get started."
          />
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredCourses.map((course) => (
              <article
                key={course.id}
                className="ledger-surface p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2 py-1 rounded-[4px] font-mono-tabular text-xs font-medium bg-primary-soft text-primary border border-primary/20 leading-none">
                      {course.id}
                    </span>
                    <StatusBadge status={course.status} size="sm" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-medium text-foreground leading-snug">
                      {course.name}
                    </h2>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {course.description || "No description provided."}
                    </p>
                  </div>
                  <p className="font-mono-tabular text-[11px] text-muted-foreground">
                    Semester {course.semester} · {course.credits}{" "}
                    {course.credits === 1 ? "Unit" : "Units"}
                  </p>
                  <Slot
                    name="courses.admin.list.cardMeta"
                    context={{ courseId: course.id, layout: "grid" }}
                  />
                </div>

                <div className="pt-3 border-t border-border flex items-center justify-end">
                  <Link
                    href={`/admin/courses/${encodeURIComponent(course.id)}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                  >
                    <span>Manage Course</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="ledger-surface overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  <th className="py-3 px-4 text-left">Code</th>
                  <th className="py-3 px-4 text-left">Course</th>
                  <th className="py-3 px-4 text-left">Term</th>
                  <th className="py-3 px-4 text-left">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredCourses.map((course) => (
                  <tr
                    key={course.id}
                    className="hover:bg-surface-muted/40 ledger-motion"
                  >
                    <td className="py-3 px-4 font-mono-tabular text-xs font-medium text-primary">
                      {course.id}
                    </td>
                    <td className="py-3 px-4 font-medium text-foreground">
                      <div>{course.name}</div>
                      <Slot
                        name="courses.admin.list.cardMeta"
                        context={{ courseId: course.id, layout: "table" }}
                      />
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                      Sem {course.semester} · {course.credits}u
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={course.status} size="sm" />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/admin/courses/${encodeURIComponent(course.id)}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <span>Open</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
          </>
        )}
      </div>

      <AddCourseModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        courses={availableCourses.map((c) => ({
          id: c.id,
          name: c.name,
          title: c.name,
          semester: c.semester,
        }))}
        onSelectCourse={handleSelectCourse}
        onAddCourse={handleAddCourse}
        allowCreate={true}
        mode={isAdmin ? "admin" : "lecturer"}
      />
    </>
  );
}
