"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  PlusIcon,
  BookOpenIcon,
  MagnifyingGlassIcon,
  StarIcon,
  ArrowRightIcon,
  SignalIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import { StarIcon as StarIconSolid } from "@heroicons/react/24/solid";
import AddCourseModal from "@/components/AddCourseModal";
import { CourseOverview } from "@/types/data";
import { api } from "@/lib/api";
import { logger } from "@/lib/logger";

export default function CoursesPage() {
  const [courses, setCourses] = useState<CourseOverview[]>([]);
  const [filteredCourses, setFilteredCourses] = useState<CourseOverview[]>([]);
  const [showBookmarked, setShowBookmarked] = useState(false);
  const [bookmarked, setBookmarked] = useState<{ [id: string]: boolean }>({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [availableCourses, setAvailableCourses] = useState<CourseOverview[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    const fetchCourses = async () => {
      setLoading(true);
      try {
        const [enrolled, allCourses] = await Promise.allSettled([
          api.get<CourseOverview[]>("/me/courses"),
          api.get<CourseOverview[]>("/courses"),
        ]);

        if (enrolled.status === "fulfilled" && Array.isArray(enrolled.value)) {
          setCourses(enrolled.value);
        }
        if (
          allCourses.status === "fulfilled" &&
          Array.isArray(allCourses.value)
        ) {
          setAvailableCourses(allCourses.value);
        }
      } catch (err) {
        logger.error("Failed to fetch courses", { err });
      } finally {
        setLoading(false);
      }
    };
    fetchCourses();
  }, []);

  useEffect(() => {
    const query = searchTerm.trim().toLowerCase();
    let results = courses.filter(
      (course) =>
        course.name?.toLowerCase().includes(query) ||
        course.id?.toLowerCase().includes(query) ||
        course.title?.toLowerCase().includes(query)
    );
    if (showBookmarked) {
      results = results.filter((course) => bookmarked[course.id]);
    }
    setFilteredCourses(results);
  }, [searchTerm, courses, showBookmarked, bookmarked]);

  const handleSelectCourse = async (courseId: string) => {
    setFeedback(null);
    try {
      await api.post(`/courses/${courseId}/enroll`, { courseId });
      const courseToAdd = availableCourses.find((c) => c.id === courseId);
      if (courseToAdd && !courses.some((c) => c.id === courseId)) {
        setCourses((prevCourses) => [...prevCourses, courseToAdd]);
      }
      setIsModalOpen(false);
      setFeedback({
        type: "success",
        message: `Enrolled in ${courseId} successfully.`,
      });
    } catch (err) {
      logger.error("Failed to enroll in course", { err, courseId });
      setFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to enroll in course.",
      });
    }
  };

  const activeSessionCutoff = new Date();
  activeSessionCutoff.setHours(activeSessionCutoff.getHours() - 3);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            My Courses
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            View enrolled courses, monitor attendance thresholds, and join
            active sessions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="btn-primary inline-flex items-center justify-center gap-2 self-start sm:self-auto"
        >
          <PlusIcon className="h-4 w-4" />
          <span>Enroll in Course</span>
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
              : "border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by course name or code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="admin-input pl-10"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowBookmarked((v) => !v)}
          className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
            showBookmarked
              ? "bg-primary-accent/10 border-primary-accent/40 text-primary-accent"
              : "bg-card-background border-border-color text-muted-foreground hover:text-foreground hover:bg-surface-subtle"
          }`}
        >
          {showBookmarked ? (
            <StarIconSolid className="h-4 w-4 text-amber-400" />
          ) : (
            <StarIcon className="h-4 w-4" />
          )}
          <span>Bookmarked</span>
        </button>
      </div>

      {/* Course Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 animate-pulse">
          {[0, 1, 2].map((i) => (
            <div key={i} className="admin-card p-6 h-64 bg-surface-subtle/40" />
          ))}
        </div>
      ) : filteredCourses.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredCourses.map((course) => {
            const hasActiveSession =
              Boolean(course.activeSessionDatetime) &&
              new Date(course.activeSessionDatetime) > activeSessionCutoff;
            const status = course.nextSession !== "N/A" ? "Ongoing" : "Upcoming";
            const progress = Math.min(
              100,
              Math.max(0, parseInt(course.attendanceRate) || 0)
            );
            const isFavorite = Boolean(bookmarked[course.id]);

            const barColor =
              progress >= 75
                ? "bg-emerald-500"
                : progress >= 50
                  ? "bg-amber-500"
                  : "bg-red-500";

            return (
              <article
                key={course.id}
                className="admin-card p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-primary-accent/40 transition-all"
              >
                <div className="space-y-4">
                  {/* Top Row: Code + Status + Bookmark */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md font-mono text-xs font-semibold bg-primary-accent/10 text-primary-accent border border-primary-accent/20">
                        {course.id}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          status === "Ongoing"
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                            : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                        }`}
                      >
                        {status}
                      </span>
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
                        isFavorite ? "Remove bookmark" : "Bookmark course"
                      }
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-amber-400 hover:bg-surface-subtle transition-colors cursor-pointer"
                    >
                      {isFavorite ? (
                        <StarIconSolid className="h-4.5 w-4.5 text-amber-400" />
                      ) : (
                        <StarIcon className="h-4.5 w-4.5" />
                      )}
                    </button>
                  </div>

                  {/* Title & Description */}
                  <div className="space-y-1.5">
                    <h2 className="font-display text-lg font-bold text-foreground line-clamp-1">
                      {course.title || course.name}
                    </h2>
                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                      {course.description || "No description provided."}
                    </p>
                  </div>

                  {/* Metadata */}
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span>
                      {course.semester}
                      {course.semester == 1 ? "st" : "nd"} Semester
                    </span>
                    <span>•</span>
                    <span>{course.credits} Units</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <UsersIcon className="h-3.5 w-3.5" />
                      {course.students}
                    </span>
                  </div>

                  {/* Attendance Progress */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        Attendance Rate
                      </span>
                      <span className="font-mono font-semibold text-foreground">
                        {course.attendanceRate || "0%"}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2.5 pt-2 border-t border-border-color">
                  <Link
                    href={`/courses/${course.id}`}
                    className="btn-secondary flex-1 inline-flex items-center justify-center gap-1.5 text-xs py-2"
                  >
                    <span>Details</span>
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </Link>

                  {hasActiveSession ? (
                    <Link
                      href={`/attendance/${course.activeSessionId}`}
                      className="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 text-xs py-2"
                    >
                      <SignalIcon className="h-3.5 w-3.5" />
                      <span>Check In</span>
                    </Link>
                  ) : (
                    <span className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-lg text-xs font-medium bg-surface-subtle/60 text-muted-foreground border border-border-color/60 cursor-not-allowed">
                      No Live Session
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="admin-card py-16 px-6 text-center space-y-3">
          <div className="mx-auto h-12 w-12 rounded-xl bg-surface-subtle border border-border-color text-muted-foreground flex items-center justify-center">
            <BookOpenIcon className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-lg font-semibold text-foreground">
              {showBookmarked ? "No bookmarked courses" : "No courses found"}
            </h3>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              {showBookmarked
                ? "Star any course card to pin it here for quick access."
                : "Enroll in a course to start tracking your lecture attendance."}
            </p>
          </div>
          {!showBookmarked && (
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="btn-primary inline-flex items-center gap-2 mt-2"
            >
              <PlusIcon className="h-4 w-4" />
              <span>Enroll in Course</span>
            </button>
          )}
        </div>
      )}

      <AddCourseModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        courses={availableCourses}
        onSelectCourse={handleSelectCourse}
      />
    </div>
  );
}
