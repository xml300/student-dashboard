"use client";
import React, { useState, useEffect } from "react";
import {
  UsersIcon,
  ChevronRightIcon,
  ChartBarIcon,
  ArrowLeftIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import OverviewTab from "./tabs/OverviewTab";
import SessionsTab from "./tabs/SessionsTab";
import StudentsTab from "./tabs/StudentsTab";
import SettingsTab from "./tabs/SettingsTab";
import { CourseDisplay } from "@/types/data";
import { api } from "@/lib/api";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "sessions", label: "Sessions" },
  { id: "students", label: "Students" },
  { id: "settings", label: "Settings" },
] as const;

const CourseManagementPage = ({ params }: { params: Promise<{ courseId: string }> }) => {
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]["id"]>("overview");
  const [course, setCourse] = useState<CourseDisplay | null>(null);

  useEffect(() => {
    params
      .then((p) => p.courseId)
      .then((courseId) => {
        if (courseId) {
          api.get<CourseDisplay>(`/admin/courses/${courseId}`).then((data) => setCourse(data));
        }
      });
  }, [params]);

  if (!course) {
    return (
      <div className="admin-card p-12 flex flex-col items-center justify-center gap-3">
        <div className="h-6 w-6 rounded-full border-2 border-primary-accent border-t-transparent animate-spin" />
        <p className="text-sm text-muted-foreground">Loading course workspace...</p>
      </div>
    );
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case "overview":
        return <OverviewTab course={course} />;
      case "sessions":
        return <SessionsTab course={course} />;
      case "students":
        return <StudentsTab course={course} />;
      case "settings":
        return <SettingsTab course={course} />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between">
        <div className="flex items-center text-xs text-muted-foreground">
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-1 hover:text-primary-accent transition-colors"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            Courses
          </Link>
          <ChevronRightIcon className="h-3.5 w-3.5 mx-1.5" />
          <span className="font-mono font-medium text-foreground">{course.courseCode || course.id}</span>
        </div>
      </div>

      {/* Course Hero Card */}
      <div className="admin-card p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-primary-accent/10 text-primary-accent font-mono text-xs font-semibold mb-2">
              {course.courseCode}
              <span>·</span>
              <span>
                {course.semester}
                {course.semester == 1 ? "st" : "nd"} Semester
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {course.courseName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="px-4 py-2.5 rounded-xl bg-surface-subtle border border-border-color flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-primary-accent/10 text-primary-accent flex items-center justify-center">
                <UsersIcon className="h-5 w-5" />
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-foreground leading-none tabular-nums">
                  {course.students.length}
                </div>
                <div className="text-[11px] text-muted-foreground mt-1">Enrolled Students</div>
              </div>
            </div>

            <div className="px-4 py-2.5 rounded-xl bg-surface-subtle border border-border-color flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-secondary-accent/10 text-secondary-accent flex items-center justify-center">
                <ChartBarIcon className="h-5 w-5" />
              </div>
              <div>
                <div className="font-mono text-lg font-bold text-foreground leading-none tabular-nums">
                  {(course.attendanceRate * 100).toFixed(1)}%
                </div>
                <div className="text-[11px] text-muted-foreground mt-1">Avg Attendance</div>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 -mb-6 flex items-center gap-1 border-t border-border-color pt-3 overflow-x-auto">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? "border-primary-accent text-primary-accent"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div>{renderTabContent()}</div>
    </div>
  );
};

export default CourseManagementPage;
