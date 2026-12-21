import { UserRole, type CourseItem, type Coursex } from "@attendiq/shared";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import CourseClient, { type ManagedCourseItem } from "./courses/CourseClient";

export default function AdminCoursesPage() {
  const { user } = useAuth();
  const isAdmin = user?.roleId === UserRole.ADMIN;

  const { data, loading, error } = useApi<{
    assigned: CourseItem[];
    catalog: CourseItem[];
  }>(async () => {
    const [assigned, catalog] = await Promise.all([
      api.get<CourseItem[]>("admin/courses"),
      api.get<CourseItem[]>("courses"),
    ]);
    return { assigned, catalog };
  }, []);

  if (loading) {
    return (
      <div className="h-48 rounded-[8px] border border-border bg-surface animate-pulse" />
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-[8px] border border-border bg-surface text-sm text-status-absent">
        {error || "Failed to load courses."}
      </div>
    );
  }

  const courses: ManagedCourseItem[] = data.assigned.map((c) => ({
    id: c.code,
    title: c.name,
    name: c.name,
    description: c.desc,
    credits: c.unit,
    semester: c.semester,
    status: c.status,
    students: 0,
    sessions: 0,
    attendanceRate: null,
    lecturers: [],
  }));

  const availableCourses: Coursex[] = data.catalog.map((c) => ({
    id: c.code,
    title: c.name,
    name: c.name,
    description: c.desc,
    credits: c.unit,
    semester: c.semester,
    status: c.status,
    students: 0,
    attendanceRate: null,
  }));

  return (
    <CourseClient
      courses={courses}
      availableCourses={availableCourses}
      isAdmin={isAdmin}
    />
  );
}
