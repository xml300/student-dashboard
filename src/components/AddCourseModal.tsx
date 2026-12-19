"use client";
import React, { useState } from "react";
import { XMarkIcon, MagnifyingGlassIcon, BookOpenIcon } from "@heroicons/react/24/outline";
import { CourseSubmit } from "@/types/data";

interface AddCourseModalProps {
  isOpen: boolean;
  onClose: () => void;
  courses: {
    id: string;
    name: string;
    title?: string;
    semester?: number;
  }[];
  onSelectCourse: (courseId: string) => void;
  allowCreate?: boolean;
  onAddCourse?: (course: CourseSubmit) => void;
}

const AddCourseModal: React.FC<AddCourseModalProps> = ({
  isOpen,
  onClose,
  courses,
  onSelectCourse,
  allowCreate = false,
  onAddCourse,
}) => {
  const [mode, setMode] = useState(allowCreate ? "create" : "select");
  const [courseName, setCourseName] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [courseDesc, setCourseDesc] = useState("");
  const [courseUnit, setCourseUnit] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [semester, setSemester] = useState("");
  const [status, setStatus] = useState("active");

  const filteredCourses = courses.filter(
    (course) =>
      course.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      course.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onAddCourse) {
      const newCourse: CourseSubmit = {
        courseCode,
        courseName,
        courseDesc,
        courseUnit: parseInt(courseUnit, 10),
        semester: semester ? parseInt(semester, 10) : 0,
        status,
      };
      onAddCourse(newCourse);
      setCourseName("");
      setCourseCode("");
      setCourseDesc("");
      setCourseUnit("");
      setSemester("");
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-2xl bg-card-background border border-border-color shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-border-color flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              {allowCreate && mode === "create" ? "Create New Course" : "Assign Existing Course"}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {allowCreate && mode === "create"
                ? "Define a new academic module for attendance tracking."
                : "Select from the institutional course catalog."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {allowCreate && (
            <div className="mb-5 p-1 rounded-lg bg-surface-subtle border border-border-color flex">
              <button
                type="button"
                onClick={() => setMode("create")}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                  mode === "create"
                    ? "bg-card-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Create New
              </button>
              <button
                type="button"
                onClick={() => setMode("select")}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                  mode === "select"
                    ? "bg-card-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Select Existing
              </button>
            </div>
          )}

          {allowCreate && mode === "create" ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="courseName" className="block text-xs font-medium text-foreground mb-1.5">
                    Course Name
                  </label>
                  <input
                    type="text"
                    id="courseName"
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value)}
                    className="admin-input"
                    placeholder="e.g. Algorithms"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="courseCode" className="block text-xs font-medium text-foreground mb-1.5">
                    Course Code
                  </label>
                  <input
                    type="text"
                    id="courseCode"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    className="admin-input font-mono"
                    placeholder="e.g. CSC 301"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="courseDesc" className="block text-xs font-medium text-foreground mb-1.5">
                  Description
                </label>
                <textarea
                  id="courseDesc"
                  value={courseDesc}
                  onChange={(e) => setCourseDesc(e.target.value)}
                  className="admin-input resize-none"
                  rows={3}
                  placeholder="Brief overview of the course syllabus..."
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="courseUnit" className="block text-xs font-medium text-foreground mb-1.5">
                    Credits
                  </label>
                  <input
                    type="number"
                    id="courseUnit"
                    value={courseUnit}
                    onChange={(e) => setCourseUnit(e.target.value)}
                    className="admin-input font-mono"
                    placeholder="3"
                    min="1"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="semester" className="block text-xs font-medium text-foreground mb-1.5">
                    Semester
                  </label>
                  <input
                    type="number"
                    id="semester"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="admin-input font-mono"
                    placeholder="1"
                    min="1"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="status" className="block text-xs font-medium text-foreground mb-1.5">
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

              <div className="flex justify-end gap-2.5 pt-4 border-t border-border-color">
                <button type="button" onClick={onClose} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Create Course
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="relative">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search catalog by course name or code..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="admin-input pl-9"
                />
              </div>
              <div className="max-h-64 overflow-y-auto divide-y divide-border-color rounded-lg border border-border-color">
                {filteredCourses.length > 0 ? (
                  filteredCourses.map((course) => (
                    <button
                      type="button"
                      key={course.id}
                      onClick={() => {
                        onSelectCourse(course.id);
                        onClose();
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-surface-subtle transition-colors flex items-center gap-3 cursor-pointer"
                    >
                      <div className="h-8 w-8 rounded-lg bg-primary-accent/10 text-primary-accent flex items-center justify-center shrink-0">
                        <BookOpenIcon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-foreground truncate">
                          {course.name || course.title}
                        </div>
                        <div className="text-xs text-muted-foreground font-mono">
                          {course.id}
                          {course.semester !== undefined &&
                            ` · ${course.semester}${
                              course.semester === 1 ? "st" : course.semester === 2 ? "nd" : "th"
                            } Semester`}
                        </div>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="p-6 text-center text-xs text-muted-foreground">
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
