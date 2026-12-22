import { useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Link from "@/components/Link";
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Save,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { UserRole } from "@attendiq/shared";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useApi } from "@/hooks/useApi";
import { Slot, useSlotRegistry } from "@/hooks/useSlots";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AvatarMonogram,
  EmptyState,
  StatusBadge,
} from "@/components/CivicPrimitives";

interface AdminCourseDetailApi {
  course: {
    code: string;
    name: string;
    desc: string;
    unit: number;
    semester: number;
    status: string;
  };
  attendance?: Array<{
    studentId: number | null;
    matricNo: string;
    username: string | null;
  }>;
  enrolledCount: number;
}

export default function AdminCourseDetailPage() {
  const { courseId = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.roleId === UserRole.ADMIN;
  const { adminCourseTabs, adminCourseRosterColumns } = useSlotRegistry();
  const defaultTab = location.pathname.endsWith("/students")
    ? "students"
    : "overview";

  const { data, loading, error, refetch } = useApi<AdminCourseDetailApi>(
    () =>
      api.get<AdminCourseDetailApi>(
        `admin/courses/${encodeURIComponent(courseId)}/detail`
      ),
    [courseId],
    Boolean(courseId)
  );

  const [studentSearch, setStudentSearch] = useState("");
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [descDraft, setDescDraft] = useState<string | null>(null);
  const [statusDraft, setStatusDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const students = useMemo(() => {
    const map = new Map<
      string,
      { studentId: number; username: string; matricNo: string }
    >();
    for (const row of data?.attendance ?? []) {
      if (!map.has(row.matricNo)) {
        map.set(row.matricNo, {
          studentId: row.studentId ?? 0,
          username: row.username || row.matricNo,
          matricNo: row.matricNo,
        });
      }
    }
    return Array.from(map.values());
  }, [data?.attendance]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.username.toLowerCase().includes(q) ||
        s.matricNo.toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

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
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    try {
      await api.patch(`/admin/courses/${encodeURIComponent(course.code)}`, {
        name: nameDraft ?? course.name,
        desc: descDraft ?? course.desc,
        status: statusDraft ?? course.status,
      });
      await refetch();
      setNameDraft(null);
      setDescDraft(null);
      setStatusDraft(null);
      setSaveMessage("Course settings saved.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCourse = async () => {
    if (
      !window.confirm(
        `Delete ${course.code} (${course.name})? This removes all sessions, enrollments, and attendance records and cannot be undone.`
      )
    ) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/admin/courses/${encodeURIComponent(course.code)}`);
      navigate("/admin/courses", { replace: true });
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete course."
      );
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <nav
        aria-label="Course breadcrumb"
        className="flex items-center gap-1.5 text-xs text-muted-foreground"
      >
        <Link
          href="/admin/courses"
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
              {course.unit === 1 ? "Unit" : "Units"} · {data.enrolledCount}{" "}
              enrolled
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-foreground">
            {course.name}
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <Slot
            name="courses.admin.detail.headerActions"
            context={{ courseId: course.code, isAdmin }}
          />
        </div>
      </section>

      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto flex-nowrap">
          <TabsTrigger value="overview" className="min-h-[44px] shrink-0">
            Overview
          </TabsTrigger>
          {adminCourseTabs.map((tab) => (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              className="min-h-[44px] shrink-0"
            >
              {tab.label}
            </TabsTrigger>
          ))}
          <TabsTrigger value="students" className="min-h-[44px] shrink-0">
            Students ({students.length})
          </TabsTrigger>
          <TabsTrigger value="settings" className="min-h-[44px] shrink-0">
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <section className="ledger-surface p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-[0.06em] text-muted-foreground">
              <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Course Summary</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
              {course.desc || "No description provided for this course."}
            </p>
            <div className="pt-3 border-t border-border flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground font-mono-tabular">
              <span>Enrolled: {data.enrolledCount}</span>
              <span>Credits: {course.unit}</span>
              <span>Semester: {course.semester}</span>
            </div>
          </section>

          <Slot
            name="courses.admin.detail.overviewPanels"
            context={{ courseId: course.code, isAdmin }}
          />
        </TabsContent>

        {adminCourseTabs.map((tab) => {
          const TabComponent = tab.component;
          return (
            <TabsContent key={tab.id} value={tab.id}>
              <TabComponent courseId={course.code} isAdmin={isAdmin} />
            </TabsContent>
          );
        })}

        <TabsContent value="students" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-lg font-medium text-foreground">
              Enrolled Students ({students.length})
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <input
                type="search"
                aria-label="Search enrolled students"
                placeholder="Search name or matric no…"
                className="admin-input pl-9"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
              />
            </div>
          </div>

          {filteredStudents.length === 0 ? (
            <EmptyState
              compact
              icon={<Users />}
              title={
                students.length === 0
                  ? "No students enrolled"
                  : "No matching students"
              }
              description={
                students.length === 0
                  ? "Enrolled students will appear in the course roster once registered."
                  : "Try clearing your search term."
              }
            />
          ) : (
            <div className="ledger-surface overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface-muted border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                    <th scope="col" className="py-3 px-4 text-left">
                      Student
                    </th>
                    <th scope="col" className="py-3 px-4 text-left">
                      Matric No
                    </th>
                    {adminCourseRosterColumns.map((col) => (
                      <th
                        key={col.id}
                        scope="col"
                        className={`py-3 px-4 text-${col.align ?? "center"}`}
                      >
                        {col.header}
                      </th>
                    ))}
                    <th scope="col" className="py-3 px-4 text-right">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStudents.map((student) => (
                    <tr
                      key={student.matricNo}
                      className="hover:bg-surface-muted/50 ledger-motion"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <AvatarMonogram
                            name={student.username}
                            size="sm"
                            tone="neutral"
                          />
                          <span className="font-medium text-foreground">
                            {student.username}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-muted-foreground">
                        {student.matricNo}
                      </td>
                      {adminCourseRosterColumns.map((col) => {
                        const Cell = col.Cell;
                        return (
                          <td
                            key={col.id}
                            className={`py-3 px-4 text-${col.align ?? "center"}`}
                          >
                            <Cell
                              courseId={course.code}
                              studentId={student.studentId}
                            />
                          </td>
                        );
                      })}
                      <td className="py-3 px-4 text-right">
                        {student.studentId > 0 ? (
                          <Link
                            href={`/admin/courses/${encodeURIComponent(course.code)}/students/${student.studentId}`}
                            className="text-xs font-medium text-primary hover:underline"
                          >
                            View Details
                          </Link>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <form
            onSubmit={(e) => void handleSaveSettings(e)}
            className="ledger-surface p-5 sm:p-6 space-y-4 max-w-2xl"
          >
            <h2 className="font-display text-lg font-medium text-foreground">
              Course Settings
            </h2>
            <div>
              <label
                htmlFor="course-name"
                className="block text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground mb-1.5"
              >
                Course Name
              </label>
              <input
                id="course-name"
                type="text"
                value={nameDraft ?? course.name}
                onChange={(e) => setNameDraft(e.target.value)}
                className="admin-input"
              />
            </div>
            <div>
              <label
                htmlFor="course-desc"
                className="block text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground mb-1.5"
              >
                Description
              </label>
              <textarea
                id="course-desc"
                rows={3}
                value={descDraft ?? course.desc}
                onChange={(e) => setDescDraft(e.target.value)}
                className="admin-input"
              />
            </div>
            <div>
              <label
                htmlFor="course-status"
                className="block text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground mb-1.5"
              >
                Status
              </label>
              <select
                id="course-status"
                value={statusDraft ?? course.status}
                onChange={(e) => setStatusDraft(e.target.value)}
                className="admin-input max-w-xs"
              >
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-3 pt-2">
              <span className="text-xs text-status-present">
                {saveMessage ?? ""}
              </span>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary min-h-[44px] cursor-pointer"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? "Saving…" : "Save Changes"}</span>
              </button>
            </div>
          </form>

          <section className="ledger-surface p-5 sm:p-6 space-y-3 max-w-2xl border-status-absent/30">
            <h2 className="font-display text-lg font-medium text-status-absent">
              Danger Zone
            </h2>
            <p className="text-xs text-muted-foreground">
              Permanently delete this course along with its lecture sessions,
              enrollments, and attendance records. This action cannot be undone.
            </p>
            {deleteError && (
              <p className="text-xs text-status-absent">{deleteError}</p>
            )}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => void handleDeleteCourse()}
                disabled={deleting}
                className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-[6px] border border-status-absent text-status-absent bg-status-absent/10 hover:bg-status-absent/20 text-sm font-medium cursor-pointer disabled:opacity-50 ledger-motion"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>{deleting ? "Deleting…" : "Delete Course"}</span>
              </button>
            </div>
          </section>

          <Slot
            name="courses.admin.settings.actions"
            context={{ courseId: course.code }}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
