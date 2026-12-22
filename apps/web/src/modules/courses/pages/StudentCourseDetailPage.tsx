import { useParams } from "react-router-dom";
import Link from "@/components/Link";
import { ArrowLeft, BookOpen, ChevronRight, Users } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import { Slot, useSlotRegistry } from "@/hooks/useSlots";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AvatarMonogram,
  EmptyState,
  KpiSlotStrip,
  KpiTile,
  StatusBadge,
} from "@/components/CivicPrimitives";

interface CourseDetailApiResponse {
  course: {
    code: string;
    name: string;
    desc: string;
    unit: number;
    semester: number;
    status: string;
  };
  overview: {
    course?: { students?: number };
  } | null;
  attendance?: Array<{
    studentId: number | null;
    matricNo: string;
    username: string | null;
  }>;
}

export default function StudentCourseDetailPage() {
  const { courseId = "" } = useParams();
  const { studentCourseTabs } = useSlotRegistry();

  const { data, loading, error } = useApi<CourseDetailApiResponse>(
    () =>
      api.get<CourseDetailApiResponse>(
        `courses/${encodeURIComponent(courseId)}/detail`
      ),
    [courseId],
    Boolean(courseId)
  );

  if (loading) {
    return (
      <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-[8px] border border-border bg-surface text-sm text-status-absent">
        {error || "Course not found."}
      </div>
    );
  }

  const course = data.course;
  const studentMap = new Map<
    string,
    { id: number; name: string; matricNo: string }
  >();
  for (const row of data.attendance ?? []) {
    if (!studentMap.has(row.matricNo)) {
      studentMap.set(row.matricNo, {
        id: row.studentId ?? 0,
        name: row.username || row.matricNo,
        matricNo: row.matricNo,
      });
    }
  }
  const students = Array.from(studentMap.values());
  const rosterCount = data.overview?.course?.students ?? students.length;

  return (
    <div className="space-y-6">
      <nav
        aria-label="Course breadcrumb"
        className="flex items-center gap-1.5 text-xs text-muted-foreground"
      >
        <Link
          href="/courses"
          className="inline-flex min-h-[44px] items-center gap-1.5 hover:text-foreground ledger-motion"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Courses</span>
        </Link>
        <ChevronRight
          className="h-3.5 w-3.5 text-border-strong"
          aria-hidden="true"
        />
        <span className="font-mono-tabular font-medium text-foreground">
          {course.code}
        </span>
      </nav>

      <section className="ledger-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center px-2 py-1 rounded-[4px] font-mono-tabular text-xs font-medium bg-primary-soft text-primary border border-primary/20 leading-none">
              {course.code}
            </span>
            <StatusBadge status={course.status} size="sm" />
            <span className="font-mono-tabular text-xs text-muted-foreground">
              Semester {course.semester} · {course.unit}{" "}
              {course.unit === 1 ? "Unit" : "Units"}
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-foreground">
            {course.name}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Slot
            name="courses.student.detail.headerActions"
            context={{ courseId: course.code }}
          />
        </div>
      </section>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto flex-nowrap">
          <TabsTrigger value="overview" className="min-h-[44px] shrink-0">
            Overview
          </TabsTrigger>
          {studentCourseTabs.map((tab) => (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              className="min-h-[44px] shrink-0"
            >
              {tab.label}
            </TabsTrigger>
          ))}
          <TabsTrigger value="students" className="min-h-[44px] shrink-0">
            Students ({rosterCount})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <KpiSlotStrip>
            <KpiTile
              label="Class Roster"
              value={rosterCount}
              tone="primary"
              context={`${course.unit} credit ${course.unit === 1 ? "unit" : "units"} · Semester ${course.semester}`}
              icon={<Users className="h-4 w-4" />}
            />
            <Slot
              name="courses.student.detail.kpis"
              context={{ courseId: course.code }}
            />
          </KpiSlotStrip>

          <section className="ledger-surface p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-[0.06em] text-muted-foreground">
              <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Course Overview</span>
            </div>
            <h3 className="font-display text-xl font-medium text-foreground">
              Course Description
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
              {course.desc || "No description provided for this course."}
            </p>
            <div className="pt-3 border-t border-border flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground font-mono-tabular">
              <span>Code: {course.code}</span>
              <span>Term: Semester {course.semester}</span>
              <span>
                Credits: {course.unit} {course.unit === 1 ? "unit" : "units"}
              </span>
            </div>
          </section>
        </TabsContent>

        {studentCourseTabs.map((tab) => {
          const TabComponent = tab.component;
          return (
            <TabsContent key={tab.id} value={tab.id}>
              <TabComponent courseId={course.code} />
            </TabsContent>
          );
        })}

        <TabsContent value="students">
          {students.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No classmates listed yet"
              description="Students enrolled in this course will appear here."
            />
          ) : (
            <section className="ledger-surface overflow-hidden">
              <div className="px-5 py-4 border-b border-border bg-surface-muted flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-medium text-foreground">
                  Class Roster
                </h3>
                <span className="font-mono-tabular text-xs text-muted-foreground">
                  {students.length} enrolled
                </span>
              </div>
              <ul className="divide-y divide-border">
                {students.map((s) => (
                  <li
                    key={s.matricNo}
                    className="px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarMonogram name={s.name} size="sm" tone="neutral" />
                      <span className="text-sm font-medium text-foreground truncate">
                        {s.name}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-xs text-muted-foreground shrink-0">
                      {s.matricNo}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
