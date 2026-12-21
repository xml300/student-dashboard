import { useMemo, useState } from "react";
import Link from "@/components/Link";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Plus,
  Radio,
  Search,
  Star,
  Users,
} from "lucide-react";
import AddCourseModal from "@/components/AddCourseModal";
import {
  ComplianceBar,
  EmptyState,
  SectionHeader,
  SessionStrip,
  StatusBadge,
  type SessionStripCell,
} from "@/components/CivicPrimitives";
import { api } from "@/lib/api";
import { MODULES } from "@/lib/features";

export interface StudentCourseCardItem {
  id: string;
  name: string;
  description: string;
  credits: number;
  semester: number;
  status: string;
  students: number;
  attended: number;
  totalRecords: number;
  attendancePercent: number;
  activeSessionId: number | null;
  sessionCells: SessionStripCell[];
}

export interface CatalogCourseItem {
  id: string;
  name: string;
  semester: number;
  credits: number;
  description: string;
  status: string;
}

interface CoursesClientProps {
  initialEnrolled: StudentCourseCardItem[];
  catalogCourses: CatalogCourseItem[];
}

export default function CoursesClient({
  initialEnrolled,
  catalogCourses,
}: CoursesClientProps) {
  const navigate = useNavigate();
  const [courses, setCourses] =
    useState<StudentCourseCardItem[]>(initialEnrolled);
  const [filterMode, setFilterMode] = useState<"all" | "active" | "bookmarked">(
    "all"
  );
  const [bookmarked, setBookmarked] = useState<Record<string, boolean>>({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const enrolledIds = useMemo(
    () => new Set(courses.map((c) => c.id)),
    [courses]
  );

  const filteredCourses = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return courses.filter((course) => {
      const matchesText =
        !query ||
        course.name.toLowerCase().includes(query) ||
        course.id.toLowerCase().includes(query);
      if (!matchesText) return false;
      if (filterMode === "active") {
        return course.status.trim().toLowerCase() === "active";
      }
      if (filterMode === "bookmarked") {
        return Boolean(bookmarked[course.id]);
      }
      return true;
    });
  }, [courses, searchTerm, filterMode, bookmarked]);

  const modalCourses = useMemo(
    () =>
      catalogCourses.map((c) => ({
        id: c.id,
        name: c.name,
        title: c.name,
        semester: c.semester,
        enrolled: enrolledIds.has(c.id),
      })),
    [catalogCourses, enrolledIds]
  );

  const handleSelectCourse = async (courseId: string) => {
    setFeedback(null);
    try {
      await api.post(`/courses/${courseId}/enroll`, { courseId });
      const catalogItem = catalogCourses.find((c) => c.id === courseId);
      if (catalogItem && !courses.some((c) => c.id === courseId)) {
        setCourses((prev) => [
          ...prev,
          {
            id: catalogItem.id,
            name: catalogItem.name,
            description: catalogItem.description,
            credits: catalogItem.credits,
            semester: catalogItem.semester,
            status: catalogItem.status,
            students: 1,
            attended: 0,
            totalRecords: 0,
            attendancePercent: 0,
            activeSessionId: null,
            sessionCells: [],
          },
        ]);
      }
      setFeedback({
        type: "success",
        message: `Enrolled in ${courseId} successfully.`,
      });
      navigate(0);
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to enroll in course.",
      });
      throw err;
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Academic Ledger"
        folio="TERM 2026 · ENROLLMENTS"
        title="My Courses"
        subtitle="Enrolled modules, session attendance strips, and live classroom check-ins."
        headingLevel="h1"
        bordered
        actions={
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="btn-primary inline-flex min-h-[44px] items-center justify-center gap-2"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Enroll in Course</span>
          </button>
        }
      />

      {feedback && (
        <div
          role="status"
          className={`rounded-[6px] border px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "border-status-present/30 bg-status-present-soft text-status-present"
              : "border-status-absent/30 bg-status-absent-soft text-status-absent"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Search & Balanced Segmented Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Search by course name or code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="admin-input pl-10"
            aria-label="Search enrolled courses"
          />
        </div>

        <div
          className="grid grid-cols-3 sm:flex items-center gap-1.5 w-full sm:w-auto"
          role="group"
          aria-label="Filter courses"
        >
          {(
            [
              { id: "all", label: `All (${courses.length})` },
              {
                id: "active",
                label: `Active (${courses.filter((c) => c.status.trim().toLowerCase() === "active").length})`,
              },
              {
                id: "bookmarked",
                label: "Saved",
              },
            ] as const
          ).map((option) => {
            const selected = filterMode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setFilterMode(option.id)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-[6px] text-xs font-medium border whitespace-nowrap ledger-motion cursor-pointer ${
                  selected
                    ? "bg-primary-soft border-primary/30 text-primary"
                    : "bg-surface border-border text-muted-foreground hover:text-foreground hover:bg-surface-muted"
                }`}
              >
                {option.id === "bookmarked" && (
                  <Star
                    className={`h-3.5 w-3.5 ${
                      selected ? "fill-current text-secondary" : ""
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Course Cards Grid */}
      {filteredCourses.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {filteredCourses.map((course) => {
            const isFavorite = Boolean(bookmarked[course.id]);
            const hasLive =
              MODULES.attendance && Boolean(course.activeSessionId);

            return (
              <article
                key={course.id}
                className="ledger-surface p-5 flex flex-col justify-between gap-4 hover:border-border-strong ledger-motion"
              >
                <div className="space-y-3.5">
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center px-2 py-1 rounded-[4px] font-mono-tabular text-xs font-medium bg-primary-soft text-primary border border-primary/20 leading-none">
                        {course.id}
                      </span>
                      <StatusBadge
                        status={hasLive ? "live" : course.status}
                        size="sm"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setBookmarked((prev) => ({
                          ...prev,
                          [course.id]: !isFavorite,
                        }))
                      }
                      aria-label={
                        isFavorite
                          ? `Remove bookmark for ${course.id}`
                          : `Bookmark ${course.id}`
                      }
                      aria-pressed={isFavorite}
                      className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] -mt-2 -mr-2 items-center justify-center rounded-[6px] text-muted-foreground hover:text-secondary hover:bg-surface-muted ledger-motion cursor-pointer"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          isFavorite ? "text-secondary fill-current" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {/* Title & Description */}
                  <div className="space-y-1">
                    <Link
                      href={`/courses/${course.id}`}
                      className="flex min-h-[44px] items-center font-display text-xl font-medium tracking-tight text-foreground hover:text-primary ledger-motion leading-snug"
                    >
                      <span className="line-clamp-2">{course.name}</span>
                    </Link>
                    <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                      {course.description || "No course description provided."}
                    </p>
                  </div>

                  {/* Metadata */}
                  <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground font-mono-tabular">
                    <span>
                      {course.semester === 1
                        ? "1st Sem"
                        : course.semester === 2
                          ? "2nd Sem"
                          : `Sem ${course.semester}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {course.credits} {course.credits === 1 ? "Unit" : "Units"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      {course.students}
                    </span>
                  </div>

                  {/* SessionStrip + 75% Mandate ComplianceBar */}
                  <div className="space-y-2.5 pt-1">
                    {course.sessionCells.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[11px] text-muted-foreground block">
                          Recent sessions
                        </span>
                        <SessionStrip cells={course.sessionCells} maxCells={12} />
                      </div>
                    )}
                    <ComplianceBar
                      value={course.attendancePercent}
                      target={75}
                      label={
                        course.totalRecords > 0
                          ? `${course.attended}/${course.totalRecords} verified`
                          : "No sessions recorded"
                      }
                      size="sm"
                    />
                  </div>
                </div>

                {/* Clean Action Footer — no disabled gray "No Live Session" noise */}
                <div className="pt-3.5 border-t border-border">
                  {hasLive ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      <Link
                        href={`/courses/${course.id}`}
                        className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 text-xs"
                      >
                        <span>Details</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <Link
                        href={`/attendance/${course.activeSessionId}`}
                        className="btn-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 text-xs"
                      >
                        <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Check In</span>
                      </Link>
                    </div>
                  ) : (
                    <Link
                      href={`/courses/${course.id}`}
                      className="btn-secondary w-full inline-flex min-h-[44px] items-center justify-center gap-1.5 text-xs"
                    >
                      <span>Open Course Details</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={
            filterMode === "bookmarked"
              ? "No saved courses"
              : searchTerm
                ? "No matching courses"
                : "No courses enrolled"
          }
          description={
            filterMode === "bookmarked"
              ? "Star any enrolled course to pin it here for quick access."
              : searchTerm
                ? "Try clearing your search or switching filters."
                : "Enroll in a course from the institutional catalog to track attendance."
          }
          action={
            filterMode !== "bookmarked" ? (
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="btn-primary inline-flex min-h-[44px] items-center gap-2"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Enroll in Course</span>
              </button>
            ) : undefined
          }
        />
      )}

      <AddCourseModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        courses={modalCourses}
        onSelectCourse={handleSelectCourse}
        mode="student"
      />
    </div>
  );
}
