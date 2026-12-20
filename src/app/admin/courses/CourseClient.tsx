"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  BookOpen,
  ArrowRight,
  Users,
  CalendarClock,
  CheckCircle2,
  UserCheck,
  LayoutGrid,
  List,
  Download,
} from "lucide-react";
import type { Coursex, CourseSubmit } from "@/types/data";
import AddCourseModal from "@/components/AddCourseModal";
import { api } from "@/lib/api";
import { logger } from "@/lib/logger";
import {
  SectionHeader,
  KpiStrip,
  StatusBadge,
  EmptyState,
  ComplianceBar,
} from "@/components/CivicPrimitives";

export interface ManagedCourseItem {
  id: string;
  title: string;
  name: string;
  description: string;
  credits: number;
  semester: number;
  status: string;
  students: number;
  sessions: number;
  attendanceRate: number | null;
  lecturerName: string;
}

interface CourseClientProps {
  courses: ManagedCourseItem[];
  availableCourses: Coursex[];
  isAdmin: boolean;
}

function normStatus(status?: string | null): string {
  return (status ?? "").trim().toLowerCase();
}

export default function CourseClient({
  courses,
  availableCourses,
  isAdmin,
}: CourseClientProps) {
  const [activeTab, setActiveTab] = useState<"all" | "active" | "archived">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [courseList, setCourseList] = useState<ManagedCourseItem[]>(courses);
  const [availableCourses_] = useState<Coursex[]>(availableCourses);
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const handleExportCatalog = () => {
    const header = [
      "Course Code",
      "Course Name",
      "Lecturer",
      "Credits",
      "Semester",
      "Status",
      "Enrolled Students",
      "Recorded Sessions",
      "Attendance Rate (%)",
    ];
    const rows = courseList.map((c) => [
      c.id,
      c.name,
      c.lecturerName,
      String(c.credits),
      String(c.semester),
      c.status,
      String(c.students),
      String(c.sessions),
      c.attendanceRate !== null ? String(c.attendanceRate) : "N/A",
    ]);
    const csv = [header, ...rows]
      .map((row) =>
        row.map((field) => `"${String(field).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "campus_course_catalog.csv";
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ type: "success", text: `Exported ${courseList.length} courses to CSV.` });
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
      const saved = await api.post<
        Partial<Coursex> & { code?: string; desc?: string; unit?: number }
      >("/admin/courses", payload);
      const id = saved.id || saved.code || course.courseCode;
      const newItem: ManagedCourseItem = {
        id,
        title: id,
        name: saved.name || course.courseName,
        description: saved.description || saved.desc || course.courseDesc,
        credits: saved.credits ?? saved.unit ?? course.courseUnit,
        semester: saved.semester ?? course.semester,
        status: saved.status || course.status || "Active",
        students: 0,
        sessions: 0,
        attendanceRate: null,
        lecturerName: isAdmin ? "Unassigned" : "Assigned to you",
      };
      setCourseList((prev) => [newItem, ...prev]);
      setModalOpen(false);
      setFeedback({ type: "success", text: `Course ${id} added successfully.` });
    } catch (error) {
      logger.error("Failed to add course", { err: error });
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to add course.",
      });
      throw error;
    }
  };

  const handleSelectCourse = async (courseId: string) => {
    setFeedback(null);
    try {
      await api.post("/admin/courses/assign", { courseId });
      const matched = availableCourses_.find((c) => c.id === courseId);
      if (matched && !courseList.some((c) => c.id === courseId)) {
        setCourseList((prev) => [
          {
            id: matched.id,
            title: matched.id,
            name: matched.name,
            description: matched.description,
            credits: matched.credits,
            semester: matched.semester,
            status: matched.status,
            students: matched.students ?? 0,
            sessions: 0,
            attendanceRate: null,
            lecturerName: isAdmin ? "Unassigned" : "Assigned to you",
          },
          ...prev,
        ]);
      }
      setModalOpen(false);
      setFeedback({ type: "success", text: `Course ${courseId} assigned.` });
    } catch (error) {
      logger.error("Failed to assign course", { err: error, courseId });
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to assign course.",
      });
      throw error;
    }
  };

  const counts = useMemo(
    () => ({
      all: courseList.length,
      active: courseList.filter((c) => normStatus(c.status) === "active").length,
      archived: courseList.filter((c) => normStatus(c.status) === "archived").length,
    }),
    [courseList]
  );

  const kpis = useMemo(() => {
    const totalEnrollments = courseList.reduce((acc, c) => acc + c.students, 0);
    const totalSessions = courseList.reduce((acc, c) => acc + c.sessions, 0);
    const ratedCourses = courseList.filter((c) => c.attendanceRate !== null);
    const avgRate =
      ratedCourses.length > 0
        ? Math.round(
            ratedCourses.reduce((acc, c) => acc + (c.attendanceRate ?? 0), 0) /
              ratedCourses.length
          )
        : null;

    return [
      {
        label: isAdmin ? "Campus Courses" : "Assigned Courses",
        value: courseList.length,
        context: `${counts.active} active · ${counts.archived} archived`,
        icon: <BookOpen />,
      },
      {
        label: "Total Enrollments",
        value: totalEnrollments,
        context: "Across listed modules",
        icon: <Users />,
      },
      {
        label: "Lecture Sessions",
        value: totalSessions,
        context: "Recorded in ledger",
        icon: <CalendarClock />,
      },
      {
        label: "Avg Attendance",
        value: avgRate !== null ? `${avgRate}%` : "—",
        context: ratedCourses.length > 0 ? `${ratedCourses.length} courses with logs` : "No logs yet",
        tone:
          avgRate === null
            ? ("default" as const)
            : avgRate >= 75
              ? ("present" as const)
              : avgRate >= 50
                ? ("late" as const)
                : ("absent" as const),
        icon: <CheckCircle2 />,
      },
    ];
  }, [courseList, counts.active, counts.archived, isAdmin]);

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
        course.name?.toLowerCase().includes(q) ||
        course.id?.toLowerCase().includes(q) ||
        course.description?.toLowerCase().includes(q) ||
        course.lecturerName?.toLowerCase().includes(q);
      return tabMatch && queryMatch;
    });
  }, [courseList, activeTab, searchQuery]);

  return (
    <>
      <div className="space-y-6">
        <SectionHeader
          headingLevel="h1"
          bordered
          eyebrow={isAdmin ? "Campus Admin · Academic Registry" : "Staff Portal · Teaching Load"}
          folio={isAdmin ? "TERM 2026 · CATALOG" : "TERM 2026 · FACULTY"}
          title={isAdmin ? "Campus Course Catalog" : "My Courses"}
          subtitle={
            isAdmin
              ? "Oversee all university courses, faculty assignments, student enrollments, and attendance compliance."
              : "Manage your assigned modules, inspect rosters, and launch live attendance sessions."
          }
          actions={
            isAdmin ? (
              <button
                type="button"
                onClick={handleExportCatalog}
                disabled={courseList.length === 0}
                className="btn-secondary min-h-[44px] disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                Export Catalog CSV
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="btn-primary min-h-[44px]"
              >
                <Plus className="h-4 w-4" />
                Add / Assign Course
              </button>
            )
          }
        />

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
              className="text-xs font-medium underline underline-offset-2 min-h-[44px] sm:min-h-[32px] px-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[4px]"
            >
              Dismiss
            </button>
          </div>
        )}

        <KpiStrip items={kpis} columns={4} />

        {/* Filter, Search & View Toggle Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter courses by status"
            className="w-full grid grid-cols-3 sm:w-auto sm:inline-flex items-center p-1 rounded-[6px] bg-surface-muted border border-border"
          >
            {(["all", "active", "archived"] as const).map((tab) => {
              const active = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveTab(tab)}
                  className={`min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-3.5 text-xs font-medium rounded-[4px] capitalize ledger-motion cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    active
                      ? "bg-surface text-foreground border border-border"
                      : "text-muted-foreground hover:text-foreground border border-transparent"
                  }`}
                >
                  <span>{tab}</span>
                  <span className="font-mono-tabular text-[11px] text-muted-foreground">
                    {counts[tab]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4 pointer-events-none" />
              <input
                type="search"
                aria-label={
                  isAdmin
                    ? "Search courses by code, title, or lecturer"
                    : "Search courses by code or title"
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isAdmin
                    ? "Search code, title, or lecturer..."
                    : "Search code or title..."
                }
                className="admin-input pl-9"
              />
            </div>

            <div
              role="group"
              aria-label="Course view layout"
              className="hidden md:inline-flex items-center p-1 rounded-[6px] bg-surface-muted border border-border shrink-0"
            >
              <button
                type="button"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                className={`h-9 w-9 inline-flex items-center justify-center rounded-[4px] ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  viewMode === "grid"
                    ? "bg-surface text-foreground border border-border"
                    : "text-muted-foreground hover:text-foreground border border-transparent"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                className={`h-9 w-9 inline-flex items-center justify-center rounded-[4px] ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  viewMode === "table"
                    ? "bg-surface text-foreground border border-border"
                    : "text-muted-foreground hover:text-foreground border border-transparent"
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Empty State */}
        {filteredCourses.length === 0 ? (
          <EmptyState
            icon={<BookOpen />}
            title={
              courseList.length === 0
                ? isAdmin
                  ? "No courses in catalog"
                  : "No courses assigned yet"
                : "No matching courses"
            }
            description={
              courseList.length === 0
                ? isAdmin
                  ? "Course records added to the academic registry will appear here for campus-wide oversight."
                  : "Assign yourself to an existing campus course or add a new module."
                : "Try adjusting your search query or switching the status filter."
            }
            action={
              courseList.length === 0 && !isAdmin ? (
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="btn-primary min-h-[44px]"
                >
                  <Plus className="h-4 w-4" />
                  Add / Assign Course
                </button>
              ) : courseList.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setActiveTab("all");
                  }}
                  className="btn-secondary min-h-[44px]"
                >
                  Clear filters
                </button>
              ) : undefined
            }
          />
        ) : viewMode === "table" ? (
          /* Desktop Ledger Table */
          <div className="hidden md:block ledger-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                    <th scope="col" className="py-3 px-4 text-left">Course</th>
                    {isAdmin && <th scope="col" className="py-3 px-4 text-left">Lecturer</th>}
                    <th scope="col" className="py-3 px-4 text-center">Credits</th>
                    <th scope="col" className="py-3 px-4 text-right">Students</th>
                    <th scope="col" className="py-3 px-4 text-right">Sessions</th>
                    <th scope="col" className="py-3 px-4 text-left min-w-[160px]">Compliance</th>
                    <th scope="col" className="py-3 px-4 text-left">Status</th>
                    <th scope="col" className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredCourses.map((course) => (
                    <tr
                      key={course.id}
                      className="hover:bg-surface-muted/50 ledger-motion"
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono-tabular text-xs font-medium text-primary">
                          {course.id}
                        </div>
                        <div className="font-medium text-foreground">{course.name}</div>
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-muted-foreground">
                          {course.lecturerName === "Unassigned" ? (
                            <span className="text-xs text-muted-foreground">
                              Unassigned
                            </span>
                          ) : (
                            course.lecturerName
                          )}
                        </td>
                      )}
                      <td className="py-3 px-4 text-center font-mono-tabular text-foreground">
                        {course.credits}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-foreground">
                        {course.students}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-muted-foreground">
                        {course.sessions}
                      </td>
                      <td className="py-3 px-4">
                        {course.attendanceRate !== null ? (
                          <ComplianceBar value={course.attendanceRate} target={75} size="sm" />
                        ) : (
                          <span className="font-mono-tabular text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {course.status.toLowerCase() === "active" ? (
                          <span className="text-xs text-muted-foreground">Active</span>
                        ) : (
                          <StatusBadge status={course.status} size="sm" />
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/admin/courses/${encodeURIComponent(course.id)}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline whitespace-nowrap"
                        >
                          Open
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* Cards View */}
        {filteredCourses.length > 0 && (
          <div
            className={`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 ${
              viewMode === "table" ? "md:hidden" : ""
            }`}
          >
            {filteredCourses.map((course) => (
              <article
                key={course.id}
                className="ledger-surface flex flex-col justify-between hover:border-border-strong ledger-motion group"
              >
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.06em] text-primary">
                        {course.id}
                      </span>
                      <h2 className="font-display text-lg font-medium text-foreground leading-snug line-clamp-2 mt-0.5 min-h-[3.1rem]">
                        {course.name}
                      </h2>
                    </div>
                    <StatusBadge status={course.status} size="sm" />
                  </div>

                  <p className="text-sm text-muted-foreground line-clamp-2 min-h-[2.5rem] leading-relaxed">
                    {course.description || "No course description recorded in the registry."}
                  </p>

                  {isAdmin && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-0.5">
                      <UserCheck className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      {course.lecturerName === "Unassigned" ? (
                        <span className="inline-flex items-center rounded-[4px] border border-status-late/25 bg-status-late-soft px-2 py-0.5 text-[11px] font-medium text-status-late">
                          Unassigned
                        </span>
                      ) : (
                        <span className="truncate">
                          Lecturer:{" "}
                          <span className="text-foreground/90">{course.lecturerName}</span>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Attendance Compliance Meter */}
                  <div className="pt-2 border-t border-border space-y-2">
                    <ComplianceBar
                      value={course.attendanceRate ?? 0}
                      target={75}
                      size="sm"
                      label={
                        course.attendanceRate !== null
                          ? "Attendance compliance"
                          : "No sessions recorded"
                      }
                    />
                    <div className="flex items-center gap-4 text-xs text-muted-foreground font-mono-tabular">
                      <span>{course.students} students</span>
                      <span>·</span>
                      <span>{course.sessions} sessions</span>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-2.5 border-t border-border bg-surface-muted/40 flex items-center justify-between gap-2 rounded-b-[8px]">
                  <span className="font-mono-tabular text-[11px] text-muted-foreground">
                    {course.credits} units · Sem {course.semester}
                  </span>
                  <Link
                    href={`/admin/courses/${encodeURIComponent(course.id)}`}
                    className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] px-2 text-xs font-medium text-primary hover:underline"
                  >
                    Open workspace
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </article>
            ))}

            {/* Trailing tile: Lecturer only (Admin exports catalog CSV instead of dead 401 CTA) */}
            {!isAdmin && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="hidden xl:flex flex-col items-center justify-center gap-2 p-6 min-h-[220px] rounded-[8px] border border-border bg-surface-muted/35 text-muted-foreground hover:bg-surface-muted/70 hover:text-foreground hover:border-border-strong ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Plus className="h-5 w-5" />
                <span className="text-sm font-medium">Add / Assign Course</span>
                <span className="text-xs text-muted-foreground">
                  Claim an existing or new teaching module
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {!isAdmin && (
        <AddCourseModal
          isOpen={modalOpen}
          courses={availableCourses_}
          onSelectCourse={handleSelectCourse}
          onClose={() => setModalOpen(false)}
          onAddCourse={handleAddCourse}
          allowCreate={true}
          mode="lecturer"
        />
      )}
    </>
  );
}
