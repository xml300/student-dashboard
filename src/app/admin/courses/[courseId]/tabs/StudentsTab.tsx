"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Search, Users } from "lucide-react";
import type { CourseDisplay, Student } from "@/types/data";
import Pagination from "@/components/admin/Pagination";
import { AvatarMonogram, StatusBadge, EmptyState } from "@/components/CivicPrimitives";
import type { CourseStudentRow } from "../CourseDetailClient";

function getRateBadge(rate: number, hasSessions: boolean) {
  if (!hasSessions) return <StatusBadge status="inactive" label="No data" size="sm" />;
  const pct = Math.round((Number(rate) || 0) * 100);
  if (pct >= 75) return <StatusBadge status="present" label={`${pct}%`} size="sm" />;
  if (pct >= 50) return <StatusBadge status="late" label={`${pct}%`} size="sm" />;
  return <StatusBadge status="absent" label={`${pct}%`} size="sm" />;
}

const StudentsTab = ({
  course,
  studentStats,
}: {
  course: CourseDisplay;
  studentStats?: CourseStudentRow[];
}) => {
  const allStudents: CourseStudentRow[] = useMemo(() => {
    if (Array.isArray(studentStats)) return studentStats;
    const raw: Student[] = Array.isArray(course.students) ? course.students : [];
    return raw.map((s) => ({
      studentId: s.studentId,
      username: s.username || "Student",
      matricNo: s.matricNo || "",
      attendedCount: 0,
      totalSessions: Array.isArray(course.recentSessions) ? course.recentSessions.length : 0,
      attendanceRate: 0,
    }));
  }, [course.students, course.recentSessions, studentStats]);

  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const studentsPerPage = 10;

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return allStudents;
    return allStudents.filter(
      (student) =>
        student.username.toLowerCase().includes(q) ||
        student.matricNo.toLowerCase().includes(q)
    );
  }, [allStudents, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / studentsPerPage));
  const currentStudents = filteredStudents.slice(
    (currentPage - 1) * studentsPerPage,
    currentPage * studentsPerPage
  );
  const courseCode = encodeURIComponent(course.courseCode || "");

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="font-display text-lg font-medium text-foreground">
          Enrolled Students ({allStudents.length})
        </h2>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input
            type="search"
            aria-label="Search enrolled students"
            placeholder="Search name or matric no..."
            className="admin-input pl-9"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      {filteredStudents.length === 0 ? (
        <EmptyState
          compact
          icon={<Users />}
          title={allStudents.length === 0 ? "No students enrolled" : "No matching students"}
          description={
            allStudents.length === 0
              ? "Enrolled students will appear in the course roster once registered."
              : "Try clearing your search term."
          }
        />
      ) : (
        <div className="ledger-surface overflow-hidden">
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  <th scope="col" className="py-3 px-4 text-left">Student</th>
                  <th scope="col" className="py-3 px-4 text-left">Matric No</th>
                  <th scope="col" className="py-3 px-4 text-center">Attended</th>
                  <th scope="col" className="py-3 px-4 text-center">Rate</th>
                  <th scope="col" className="py-3 px-4 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {currentStudents.map((student) => (
                  <tr
                    key={student.studentId}
                    className="hover:bg-surface-muted/50 ledger-motion"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <AvatarMonogram name={student.username} size="sm" tone="neutral" />
                        <span className="font-medium text-foreground">{student.username}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                      {student.matricNo}
                    </td>
                    <td className="py-3 px-4 text-center font-mono-tabular text-muted-foreground">
                      {student.attendedCount} / {student.totalSessions}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {getRateBadge(student.attendanceRate, student.totalSessions > 0)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/admin/courses/${courseCode}/students/${student.studentId}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        View details
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="sm:hidden divide-y divide-border">
            {currentStudents.map((student) => (
              <div key={student.studentId} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarMonogram name={student.username} size="sm" tone="neutral" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">
                        {student.username}
                      </div>
                      <div className="font-mono-tabular text-xs text-muted-foreground">
                        {student.matricNo}
                      </div>
                    </div>
                  </div>
                  {getRateBadge(student.attendanceRate, student.totalSessions > 0)}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-mono-tabular">
                    {student.attendedCount}/{student.totalSessions} sessions
                  </span>
                  <Link
                    href={`/admin/courses/${courseCode}/students/${student.studentId}`}
                    className="inline-flex items-center gap-1 min-h-[44px] px-2 font-medium text-primary hover:underline"
                  >
                    Details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />
    </div>
  );
};

export default StudentsTab;
