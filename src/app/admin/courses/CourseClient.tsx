"use client";
import { useState } from "react";
import Link from "next/link";
import {
  PlusIcon,
  MagnifyingGlassIcon,
  BookOpenIcon,
  ArrowRightIcon,
  AcademicCapIcon,
} from "@heroicons/react/24/outline";
import { Coursex, CourseSubmit } from "@/types/data";
import AddCourseModal from "@/components/AddCourseModal";
import { api } from "@/lib/api";
import { logger } from "@/lib/logger";

export default function CourseClient({
  courses,
  availableCourses,
}: {
  courses: Coursex[];
  availableCourses: Coursex[];
}) {
  const [activeTab, setActiveTab] = useState<"all" | "active" | "archived">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [courses_, setCourses] = useState<Coursex[]>(courses);
  const [availableCourses_] = useState<Coursex[]>(availableCourses);
  const [modalOpen, setModalOpen] = useState(false);

  const handleAddCourse = async (course: CourseSubmit) => {
    try {
      const savedCourse = await api.post<Coursex>("/admin/courses", course);
      setCourses((prev) => [...prev, savedCourse]);
      setModalOpen(false);
    } catch (error) {
      logger.error("Failed to add course", { err: error });
    }
  };

  const handleSelectCourse = async (courseId: string) => {
    try {
      const data = await api.post("/admin/courses/assign", { courseId });
      if (!data) throw new Error("Failed to assign course to lecturer");
      const matched = availableCourses_.find((c) => c.id === courseId);
      if (matched && !courses_.some((c) => c.id === courseId)) {
        setCourses((prev) => [...prev, matched]);
      }
      setModalOpen(false);
    } catch (error) {
      logger.error("Failed to assign course", { err: error, courseId });
    }
  };

  const filteredCourses = courses_.filter((course) => {
    const tabMatch = activeTab === "all" || course.status === activeTab;
    const q = searchQuery.trim().toLowerCase();
    const queryMatch =
      !q ||
      course.name?.toLowerCase().includes(q) ||
      course.id?.toLowerCase().includes(q) ||
      course.description?.toLowerCase().includes(q);
    return tabMatch && queryMatch;
  });

  const counts = {
    all: courses_.length,
    active: courses_.filter((c) => c.status === "active").length,
    archived: courses_.filter((c) => c.status === "archived").length,
  };

  const renderStatusPill = (status?: string) => {
    if (status === "active") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Active
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-surface-subtle text-muted-foreground capitalize">
        <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
        {status || "Archived"}
      </span>
    );
  };

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Courses
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage assigned modules, track attendance sessions, and add new courses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-primary-accent text-white rounded-lg hover:brightness-105 shadow-sm shadow-primary-accent/20 transition-all cursor-pointer"
          >
            <PlusIcon className="h-4 w-4" />
            Add Course
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-lg bg-surface-subtle border border-border-color self-start">
            {(["all", "active", "archived"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === tab
                    ? "bg-card-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{tab}</span>
                <span className="font-mono text-[11px] opacity-70">{counts[tab]}</span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search courses by name or code..."
              className="admin-input pl-9"
            />
          </div>
        </div>

        {/* Course Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredCourses.map((course) => (
            <div
              key={course.id}
              className="admin-card flex flex-col justify-between hover:border-primary-accent/40 hover:shadow-md transition-all group"
            >
              <div className="p-5">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="h-10 w-10 rounded-lg bg-primary-accent/10 text-primary-accent flex items-center justify-center shrink-0">
                    <BookOpenIcon className="h-5 w-5" />
                  </div>
                  {renderStatusPill(course.status)}
                </div>

                <h2 className="text-base font-semibold text-foreground group-hover:text-primary-accent transition-colors line-clamp-1">
                  {course.name}
                </h2>
                <p className="text-xs font-mono text-muted-foreground mt-0.5">{course.id}</p>

                <p className="text-sm text-muted-foreground mt-3 line-clamp-2 min-h-[2.5rem]">
                  {course.description || "No course description provided."}
                </p>

                <div className="flex flex-wrap items-center gap-2 mt-4">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface-subtle text-xs font-medium text-foreground/80">
                    <AcademicCapIcon className="h-3.5 w-3.5 text-muted-foreground" />
                    {course.credits} Credits
                  </span>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-surface-subtle text-xs font-medium text-foreground/80">
                    Semester {course.semester}
                  </span>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-border-color bg-surface-subtle/40 rounded-b-[0.875rem] flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Course workspace</span>
                <Link
                  href={`/admin/courses/${course.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary-accent hover:underline"
                >
                  Open course
                  <ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          ))}

          {/* Add New Course Tile */}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="min-h-[220px] rounded-[0.875rem] border-2 border-dashed border-border-color flex flex-col items-center justify-center p-8 text-muted-foreground hover:border-primary-accent hover:text-primary-accent hover:bg-primary-accent/[0.03] transition-all cursor-pointer"
          >
            <div className="h-11 w-11 rounded-full bg-surface-subtle flex items-center justify-center mb-3">
              <PlusIcon className="h-5 w-5" />
            </div>
            <span className="text-sm font-semibold">Add New Course</span>
            <span className="text-xs text-muted-foreground mt-1">
              Create or assign an existing module
            </span>
          </button>
        </div>

        {filteredCourses.length === 0 && (
          <div className="admin-card p-10 text-center">
            <p className="text-sm font-medium text-foreground">No matching courses found</p>
            <p className="text-xs text-muted-foreground mt-1">
              Try adjusting your search query or status filter.
            </p>
          </div>
        )}
      </div>

      <AddCourseModal
        isOpen={modalOpen}
        courses={availableCourses_}
        onSelectCourse={handleSelectCourse}
        onClose={() => setModalOpen(false)}
        onAddCourse={handleAddCourse}
        allowCreate={true}
      />
    </>
  );
}
