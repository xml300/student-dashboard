import { useMemo, useState } from "react";
import Link from "@/components/Link";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, Plus, Search, Star } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { Slot } from "@/hooks/useSlots";
import {
  EmptyState,
  SectionHeader,
  StatusBadge,
} from "@/components/CivicPrimitives";
import AddCourseModal from "@/modules/courses/components/AddCourseModal";

interface StudentCoursesOverviewResponse {
  enrolledCourses: Array<{
    code: string;
    name: string;
    desc: string;
    unit: number;
    semester: number;
    status: string;
  }>;
  allCourses: Array<{
    code: string;
    name: string;
    desc: string;
    unit: number;
    semester: number;
    status: string;
  }>;
}

export default function StudentCoursesPage() {
  const navigate = useNavigate();
  const { data, loading, error } = useApi<StudentCoursesOverviewResponse>(
    () => api.get<StudentCoursesOverviewResponse>("courses/student-overview"),
    []
  );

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

  const enrolled = data?.enrolledCourses ?? [];
  const catalog = data?.allCourses ?? [];

  const enrolledIds = useMemo(
    () => new Set(enrolled.map((c) => c.code)),
    [enrolled]
  );

  const filteredCourses = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return enrolled.filter((course) => {
      const matchesText =
        !query ||
        course.name.toLowerCase().includes(query) ||
        course.code.toLowerCase().includes(query);
      if (!matchesText) return false;
      if (filterMode === "active") {
        return course.status.trim().toLowerCase() === "active";
      }
      if (filterMode === "bookmarked") {
        return Boolean(bookmarked[course.code]);
      }
      return true;
    });
  }, [enrolled, searchTerm, filterMode, bookmarked]);

  const modalCourses = useMemo(
    () =>
      catalog.map((c) => ({
        id: c.code,
        name: c.name,
        title: c.name,
        semester: c.semester,
        enrolled: enrolledIds.has(c.code),
      })),
    [catalog, enrolledIds]
  );

  const handleSelectCourse = async (courseId: string) => {
    setFeedback(null);
    try {
      await api.post(`/courses/${courseId}/enroll`, { courseId });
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

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-20 rounded-[8px] border border-border bg-surface animate-pulse" />
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 rounded-[8px] border border-border bg-surface animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-[8px] border border-border bg-surface text-sm text-status-absent">
        {error || "Failed to load courses."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Academic Catalog"
        title="My Courses"
        subtitle="Your enrolled courses this term."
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
          className={`rounded-[6px] border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "bg-status-present-soft border-status-present/25 text-status-present"
              : "bg-status-absent-soft border-status-absent/25 text-status-absent"
          }`}
        >
          {feedback.message}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search enrolled courses…"
            className="admin-input pl-9"
          />
        </div>

        <div className="inline-flex items-center gap-1 rounded-[6px] border border-border bg-surface p-1">
          {(
            [
              { id: "all", label: "All" },
              { id: "active", label: "Active" },
              { id: "bookmarked", label: "Bookmarked" },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setFilterMode(mode.id)}
              className={`relative min-h-[36px] px-3 rounded-[4px] text-xs font-medium ledger-motion cursor-pointer after:absolute after:-inset-y-1 after:inset-x-0 after:content-[''] md:after:hidden ${
                filterMode === mode.id
                  ? "bg-primary-soft text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {filteredCourses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={
            enrolled.length === 0
              ? "No enrolled courses yet"
              : "No matching courses"
          }
          description={
            enrolled.length === 0
              ? "Enroll in a course from the catalog to get started."
              : "Try adjusting your search or filter."
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCourses.map((course) => {
            const isStarred = Boolean(bookmarked[course.code]);
            return (
              <article
                key={course.code}
                className="ledger-surface p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center px-2 py-1 rounded-[4px] font-mono-tabular text-xs font-medium bg-primary-soft text-primary border border-primary/20 leading-none">
                        {course.code}
                      </span>
                      <StatusBadge status={course.status} size="sm" />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setBookmarked((prev) => ({
                          ...prev,
                          [course.code]: !prev[course.code],
                        }))
                      }
                      aria-label={
                        isStarred ? "Remove bookmark" : "Bookmark course"
                      }
                      className="relative inline-flex h-8 w-8 items-center justify-center rounded-[4px] text-muted-foreground hover:text-foreground hover:bg-surface-muted cursor-pointer after:absolute after:-inset-1.5 after:content-[''] md:after:hidden"
                    >
                      <Star
                        className={`h-4 w-4 ${isStarred ? "fill-primary text-primary" : ""}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-medium text-foreground leading-snug">
                      {course.name}
                    </h2>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {course.desc || "No description provided."}
                    </p>
                  </div>

                  <p className="font-mono-tabular text-[11px] text-muted-foreground">
                    Semester {course.semester} · {course.unit}{" "}
                    {course.unit === 1 ? "Unit" : "Units"}
                  </p>

                  <Slot
                    name="courses.student.cardMeta"
                    context={{
                      courseId: course.code,
                      courseStatus: course.status,
                    }}
                  />
                </div>

                <div className="pt-3 border-t border-border flex items-center justify-end">
                  <Link
                    href={`/courses/${encodeURIComponent(course.code)}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                  >
                    <span>Open Course</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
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
