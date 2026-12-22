"use client";

import React, { useEffect, useState } from "react";
import { X, Search, BookOpen, Check, AlertCircle } from "lucide-react";
import type { CourseSubmit } from "@attendiq/shared";

interface AddCourseModalProps {
  isOpen: boolean;
  onClose: () => void;
  courses: {
    id: string;
    name: string;
    title?: string;
    semester?: number;
    enrolled?: boolean;
  }[];
  onSelectCourse: (courseId: string) => void | Promise<void>;
  allowCreate?: boolean;
  onAddCourse?: (course: CourseSubmit) => void | Promise<void>;
  mode?: "student" | "lecturer" | "admin";
}

const AddCourseModal: React.FC<AddCourseModalProps> = ({
  isOpen,
  onClose,
  courses,
  onSelectCourse,
  allowCreate = false,
  onAddCourse,
  mode = "student",
}) => {
  const isAdmin = mode === "admin";
  const isLecturer = mode === "lecturer";
  const canSelectExisting = !isAdmin;
  const showModeToggle = allowCreate && canSelectExisting;

  const [tab, setTab] = useState<"create" | "select">(
    allowCreate ? "create" : "select"
  );
  const [courseName, setCourseName] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [courseDesc, setCourseDesc] = useState("");
  const [courseUnit, setCourseUnit] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [semester, setSemester] = useState("");
  const [status, setStatus] = useState("active");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setTab(allowCreate ? "create" : "select");
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, allowCreate, onClose]);

  const query = searchTerm.trim().toLowerCase();
  const filteredCourses = courses.filter(
    (course) =>
      (course.name || course.title || "").toLowerCase().includes(query) ||
      course.id.toLowerCase().includes(query)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCourse || submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const newCourse: CourseSubmit = {
        courseCode: courseCode.trim(),
        courseName: courseName.trim(),
        courseDesc: courseDesc.trim(),
        courseUnit: parseInt(courseUnit, 10),
        semester: semester ? parseInt(semester, 10) : 0,
        status,
      };
      await onAddCourse(newCourse);
      setCourseName("");
      setCourseCode("");
      setCourseDesc("");
      setCourseUnit("");
      setSemester("");
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to save course. Please review the details and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelect = async (courseId: string) => {
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await onSelectCourse(courseId);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to select this course. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const isCreateView = allowCreate && (tab === "create" || !canSelectExisting);

  const modalTitle = isCreateView
    ? "Create New Course"
    : isLecturer
      ? "Assign Existing Course"
      : "Enroll in a Course";

  const modalSubtitle = isCreateView
    ? isAdmin
      ? "Add a new module to the institutional course catalog."
      : "Define a new academic module for attendance tracking."
    : isLecturer
      ? "Select a catalog course to add to your teaching load."
      : "Select from the institutional course catalog.";

  const activeBadgeLabel = isLecturer ? "Assigned" : "Enrolled";
  const actionLabel = isLecturer ? "Assign" : "Add";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-ink/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-course-modal-title"
    >
      <div
        className="relative w-full sm:max-w-lg rounded-t-[8px] sm:rounded-[8px] bg-surface border border-border shadow-xl overflow-hidden max-h-[90vh] flex flex-col safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="add-course-modal-title"
              className="font-display text-xl font-medium tracking-tight text-foreground"
            >
              {modalTitle}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[6px] border border-border bg-surface text-muted-foreground hover:text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ledger-motion cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-[6px] border border-status-absent/30 bg-status-absent-soft px-3.5 py-2.5 text-xs font-medium text-status-absent flex items-start gap-2"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorMsg}</span>
            </div>
          )}

          {showModeToggle && (
            <div
              className="p-1 rounded-[6px] bg-surface-muted border border-border flex gap-1"
              role="group"
              aria-label="Course modal mode"
            >
              <button
                type="button"
                aria-pressed={tab === "create"}
                onClick={() => {
                  setErrorMsg(null);
                  setTab("create");
                }}
                className={`flex-1 min-h-[44px] py-1.5 text-xs font-medium rounded-[4px] ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  tab === "create"
                    ? "bg-surface text-foreground border border-border"
                    : "text-muted-foreground hover:text-foreground border border-transparent"
                }`}
              >
                Create New
              </button>
              <button
                type="button"
                aria-pressed={tab === "select"}
                onClick={() => {
                  setErrorMsg(null);
                  setTab("select");
                }}
                className={`flex-1 min-h-[44px] py-1.5 text-xs font-medium rounded-[4px] ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  tab === "select"
                    ? "bg-surface text-foreground border border-border"
                    : "text-muted-foreground hover:text-foreground border border-transparent"
                }`}
              >
                {isLecturer ? "Assign Existing" : "Select Existing"}
              </button>
            </div>
          )}

          {isCreateView ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="courseName"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    Course Name
                  </label>
                  <input
                    type="text"
                    id="courseName"
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value)}
                    className="admin-input"
                    placeholder="e.g. Algorithms"
                    autoFocus
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="courseCode"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    Course Code
                  </label>
                  <input
                    type="text"
                    id="courseCode"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    className="admin-input font-mono-tabular"
                    placeholder="e.g. CSC 301"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="courseDesc"
                  className="block text-xs font-medium text-foreground mb-1.5"
                >
                  Description
                </label>
                <textarea
                  id="courseDesc"
                  value={courseDesc}
                  onChange={(e) => setCourseDesc(e.target.value)}
                  className="admin-input resize-none py-2.5"
                  rows={3}
                  placeholder="Brief overview of the course syllabus..."
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="courseUnit"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    Credits
                  </label>
                  <input
                    type="number"
                    id="courseUnit"
                    value={courseUnit}
                    onChange={(e) => setCourseUnit(e.target.value)}
                    className="admin-input font-mono-tabular"
                    placeholder="3"
                    min="1"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="semester"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    Semester
                  </label>
                  <input
                    type="number"
                    id="semester"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="admin-input font-mono-tabular"
                    placeholder="1"
                    min="1"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="status"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    Status
                  </label>
                  <select
                    id="status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="admin-input"
                    required
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-secondary min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary min-h-[44px] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {submitting ? "Creating..." : "Create Course"}
                </button>
              </div>
            </form>
          ) : isAdmin ? (
            <div className="rounded-[6px] border border-border bg-surface-muted p-4 text-sm text-muted-foreground space-y-2">
              <p className="font-medium text-foreground">
                Institutional Catalog Oversight
              </p>
              <p className="text-xs leading-relaxed">
                Campus administrators manage catalog courses directly from the
                catalog directory. Self-enrollment is reserved for students.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative">
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Search course catalog by name or code"
                  placeholder="Search catalog by course name or code..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="admin-input pl-10"
                  autoFocus
                />
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-border rounded-[6px] border border-border bg-surface">
                {filteredCourses.length > 0 ? (
                  filteredCourses.map((course) => {
                    const isEnrolled = Boolean(course.enrolled);
                    return (
                      <button
                        type="button"
                        key={course.id}
                        disabled={isEnrolled || submitting}
                        onClick={() => handleSelect(course.id)}
                        className={`w-full min-h-[56px] text-left px-4 py-3 flex items-center justify-between gap-3 ledger-motion focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                          isEnrolled
                            ? "opacity-60 cursor-default bg-surface-muted/40"
                            : "hover:bg-surface-muted cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-9 w-9 rounded-[6px] border border-primary/20 bg-primary-soft text-primary flex items-center justify-center shrink-0">
                            <BookOpen className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-foreground truncate">
                              {course.name || course.title}
                            </div>
                            <div className="font-mono-tabular text-xs text-muted-foreground">
                              {course.id}
                              {course.semester !== undefined &&
                                ` · ${course.semester}${
                                  course.semester === 1
                                    ? "st"
                                    : course.semester === 2
                                      ? "nd"
                                      : "th"
                                } Sem`}
                            </div>
                          </div>
                        </div>
                        {isEnrolled ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-status-present shrink-0">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            {activeBadgeLabel}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-primary shrink-0">
                            {actionLabel}
                          </span>
                        )}
                      </button>
                    );
                  })
                ) : (
                  <div className="p-6 text-center text-sm text-muted-foreground">
                    No matching courses available.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AddCourseModal;
