import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { deriveSessionStatus, formatLedgerDate } from "@/lib/format";
import type { SessionStripCell } from "@/components/CivicPrimitives";
import CoursesClient, {
  type CatalogCourseItem,
  type StudentCourseCardItem,
} from "./courses/CoursesClient";

interface StudentCoursesOverviewResponse {
  enrolledCourses: Array<{
    code: string;
    name: string;
    desc: string;
    unit: number;
    semester: number;
    status: string;
  }>;
  allCourses: Array<{
    code: string;
    name: string;
    desc: string;
    unit: number;
    semester: number;
    status: string;
  }>;
  attendanceRows: Array<{
    sessionId: number | null;
    record: number;
    courseCode?: string | null;
  }>;
  sessions: Array<{
    id: number;
    courseCode: string | null;
    startedAt: string;
    endedAt: string | null;
    duration: number;
    status: string;
  }>;
}

export default function StudentCoursesPage() {
  const { data, loading, error } = useApi<StudentCoursesOverviewResponse>(
    () => api.get<StudentCoursesOverviewResponse>("courses/student-overview"),
    []
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-20 rounded-[8px] border border-border bg-surface animate-pulse" />
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 rounded-[8px] border border-border bg-surface animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-[8px] border border-border bg-surface text-sm text-status-absent">
        {error || "Failed to load courses."}
      </div>
    );
  }

  const nowMs = Date.now();
  const recordBySession = new Map<number, number>();
  for (const r of data.attendanceRows) {
    if (r.sessionId !== null) recordBySession.set(r.sessionId, r.record);
  }

  const initialEnrolled: StudentCourseCardItem[] = data.enrolledCourses.map(
    (c) => {
      const courseSessions = data.sessions.filter(
        (s) => s.courseCode === c.code
      );
      const liveSession = courseSessions.find(
        (s) =>
          deriveSessionStatus(s.startedAt, s.endedAt, s.duration, s.status, nowMs) ===
          "live"
      );
      let attended = 0;
      let totalRecords = 0;
      const cells: SessionStripCell[] = courseSessions.slice(-12).map((s) => {
        const rec = recordBySession.get(s.id);
        if (rec !== undefined) {
          totalRecords += 1;
          if (rec === 1) attended += 1;
        }
        const st = deriveSessionStatus(
          s.startedAt,
          s.endedAt,
          s.duration,
          s.status,
          nowMs
        );
        return {
          id: String(s.id),
          status:
            rec === 1
              ? "present"
              : rec === 0 && st === "completed"
                ? "absent"
                : "upcoming",
          label: formatLedgerDate(s.startedAt),
        };
      });

      const attendancePercent =
        totalRecords > 0 ? Math.round((attended / totalRecords) * 100) : 0;

      return {
        id: c.code,
        name: c.name,
        description: c.desc,
        credits: c.unit,
        semester: c.semester,
        status: c.status,
        students: 0,
        attended,
        totalRecords,
        attendancePercent,
        activeSessionId: liveSession?.id ?? null,
        sessionCells: cells,
      };
    }
  );

  const catalogCourses: CatalogCourseItem[] = data.allCourses.map((c) => ({
    id: c.code,
    name: c.name,
    semester: c.semester,
    credits: c.unit,
    description: c.desc,
    status: c.status,
  }));

  return (
    <CoursesClient
      initialEnrolled={initialEnrolled}
      catalogCourses={catalogCourses}
    />
  );
}
