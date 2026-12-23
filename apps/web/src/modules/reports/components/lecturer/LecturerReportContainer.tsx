import { useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { FileBarChart2, SlidersHorizontal, X } from "lucide-react";
import FilterPanel, { FilterType } from "./FilterPanel";
import ReportDisplay from "./ReportDisplay";
import DataVisualizations from "./DataVisualizations";
import StudentInsights from "./StudentInsights";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { EmptyState } from "@/components/CivicPrimitives";
import type { Course } from "@attendiq/shared";

export interface AttendanceData {
  date: string;
  studentName: string;
  studentId: number;
  matricNo: string;
  status: string;
  scheduledTime: string;
  checkInTime: string;
  notes: string;
}

export interface Summary {
  id: number;
  totalStudents: number;
  totalSessions: number;
  avgAttendance: number;
  totalAbsences: number;
}

interface LecturerReportContainerProps {
  courses: Course[];
  selectedCourseId?: string;
  initialRecords: AttendanceData[];
  initialSummary: Summary;
  isAdmin: boolean;
}

const EMPTY_FILTERS: FilterType = {
  dateRange: "this-semester",
  student: "",
  statuses: [],
};

export default function LecturerReportContainer({
  courses,
  selectedCourseId,
  initialRecords,
  initialSummary,
  isAdmin,
}: LecturerReportContainerProps) {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<FilterType>(EMPTY_FILTERS);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.dateRange && filters.dateRange !== "this-semester") count += 1;
    if (filters.student?.trim()) count += 1;
    if (filters.statuses?.length) count += filters.statuses.length;
    return count;
  }, [filters]);

  const handleCourseChange = useCallback(
    (courseId: string) => {
      if (!courseId || courseId === "disabled") return;
      navigate(`/admin/attendance-reports?courseId=${encodeURIComponent(courseId)}`);
    },
    [navigate]
  );

  const handleFilterChange = useCallback((nextFilters: FilterType) => {
    setFilters(nextFilters);
  }, []);

  const filteredAttendance = useMemo(() => {
    return initialRecords.filter((record) => {
      let dateMatch = true;
      if (filters.dateRange && filters.dateRange !== "this-semester" && record.date) {
        const today = new Date();
        const recDate = new Date(record.date);
        switch (filters.dateRange) {
          case "today":
            dateMatch = recDate.toDateString() === today.toDateString();
            break;
          case "yesterday": {
            const yesterday = new Date(today);
            yesterday.setDate(today.getDate() - 1);
            dateMatch = recDate.toDateString() === yesterday.toDateString();
            break;
          }
          case "this-week": {
            const weekStart = new Date(today);
            weekStart.setDate(today.getDate() - today.getDay());
            weekStart.setHours(0, 0, 0, 0);
            dateMatch = recDate >= weekStart && recDate <= today;
            break;
          }
          case "last-week": {
            const lastWeekStart = new Date(today);
            lastWeekStart.setDate(today.getDate() - today.getDay() - 7);
            lastWeekStart.setHours(0, 0, 0, 0);
            const lastWeekEnd = new Date(lastWeekStart);
            lastWeekEnd.setDate(lastWeekStart.getDate() + 6);
            lastWeekEnd.setHours(23, 59, 59, 999);
            dateMatch = recDate >= lastWeekStart && recDate <= lastWeekEnd;
            break;
          }
          case "this-month":
            dateMatch =
              recDate.getMonth() === today.getMonth() &&
              recDate.getFullYear() === today.getFullYear();
            break;
          case "last-month": {
            const lastMonth = today.getMonth() === 0 ? 11 : today.getMonth() - 1;
            const lastMonthYear =
              lastMonth === 11 ? today.getFullYear() - 1 : today.getFullYear();
            dateMatch =
              recDate.getMonth() === lastMonth &&
              recDate.getFullYear() === lastMonthYear;
            break;
          }
          default:
            dateMatch = true;
        }
      }

      let studentMatch = true;
      if (filters.student?.trim()) {
        const search = filters.student.trim().toLowerCase();
        studentMatch =
          record.studentName?.toLowerCase().includes(search) ||
          record.matricNo?.toLowerCase().includes(search) ||
          `${record.studentId}`.toLowerCase().includes(search);
      }

      let statusMatch = true;
      if (filters.statuses && filters.statuses.length > 0) {
        const recStatus = (record.status || "").toLowerCase();
        statusMatch = filters.statuses.some((f) => {
          const target = f.toLowerCase();
          if (target === "absent") return recStatus.includes("absent");
          if (target === "excused") return recStatus.includes("excused");
          return recStatus === target;
        });
      }

      return dateMatch && studentMatch && statusMatch;
    });
  }, [initialRecords, filters]);

  if (courses.length === 0) {
    return (
      <EmptyState
        icon={<FileBarChart2 />}
        title="No courses available for reporting"
        description={
          isAdmin
            ? "Add campus courses to begin generating attendance reports."
            : "Once courses are assigned to your account, their attendance reports will appear here."
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 lg:gap-6">
      {/* Mobile Compact Bar: Course selector + collapsible Filters (N) toggle */}
      <div className="lg:hidden space-y-3">
        <div className="flex items-stretch gap-2">
          <div className="flex-1 min-w-0">
            <Select value={selectedCourseId} onValueChange={handleCourseChange}>
              <SelectTrigger
                aria-label="Select course for report"
                className="w-full min-h-[44px]"
              >
                <SelectValue placeholder="Select a course" />
              </SelectTrigger>
              <SelectContent>
                {courses.map((course) => (
                  <SelectItem key={course.id} value={course.id}>
                    {course.id} — {course.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <button
            type="button"
            aria-expanded={mobileFiltersOpen}
            aria-controls="mobile-report-filters"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className={`min-h-[44px] px-3.5 rounded-[6px] border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 ledger-motion cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              mobileFiltersOpen || activeFilterCount > 0
                ? "bg-primary-soft text-primary border-primary/35"
                : "bg-surface text-foreground border-border hover:bg-surface-muted"
            }`}
          >
            {mobileFiltersOpen ? (
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="font-mono-tabular inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] px-1">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {mobileFiltersOpen && (
          <div id="mobile-report-filters">
            <FilterPanel filters={filters} onChange={handleFilterChange} />
          </div>
        )}
      </div>

      {/* Desktop Left Sidebar Controls */}
      <div className="hidden lg:block lg:col-span-1 space-y-4">
        <div className="ledger-surface p-4 space-y-2">
          <label
            htmlFor="course-select"
            className="block text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground"
          >
            Course / Module
          </label>
          <Select value={selectedCourseId} onValueChange={handleCourseChange}>
            <SelectTrigger id="course-select" className="w-full min-h-[44px]">
              <SelectValue placeholder="Select a course" />
            </SelectTrigger>
            <SelectContent>
              {courses.map((course) => (
                <SelectItem key={course.id} value={course.id}>
                  {course.id} — {course.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <FilterPanel filters={filters} onChange={handleFilterChange} />
      </div>

      <div className="lg:col-span-3 min-w-0">
        {!selectedCourseId ? (
          <EmptyState
            icon={<FileBarChart2 />}
            title="Select a course"
            description="Choose a module from the selector to inspect attendance details and exports."
          />
        ) : (
          <Tabs defaultValue="report" className="space-y-4">
            <TabsList className="w-full grid grid-cols-3 sm:w-auto sm:inline-flex">
              <TabsTrigger
                value="report"
                className="min-h-[44px] px-2.5 sm:px-3 text-xs sm:text-sm whitespace-nowrap"
              >
                <span className="sm:hidden">Report</span>
                <span className="hidden sm:inline">Detailed Report</span>
              </TabsTrigger>
              <TabsTrigger
                value="visualizations"
                className="min-h-[44px] px-2.5 sm:px-3 text-xs sm:text-sm whitespace-nowrap"
              >
                <span className="sm:hidden">Charts</span>
                <span className="hidden sm:inline">Visualizations</span>
              </TabsTrigger>
              <TabsTrigger
                value="insights"
                className="min-h-[44px] px-2.5 sm:px-3 text-xs sm:text-sm whitespace-nowrap"
              >
                <span className="sm:hidden">Insights</span>
                <span className="hidden sm:inline">Student Insights</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="report">
              <ReportDisplay
                courseId={selectedCourseId}
                attendanceData={filteredAttendance}
                summary={initialSummary}
              />
            </TabsContent>

            <TabsContent value="visualizations">
              <DataVisualizations attendanceData={filteredAttendance} />
            </TabsContent>

            <TabsContent value="insights">
              <StudentInsights attendanceData={filteredAttendance} />
            </TabsContent>
          </Tabs>
        )}
      </div>
    </div>
  );
}
