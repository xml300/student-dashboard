import Link from "@/components/Link";
import {
  Activity as ActivityIcon,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Smartphone,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { MODULES } from "@/lib/features";
import { useApi } from "@/lib/useApi";
import {
  ComplianceBar,
  EmptyState,
  KpiStrip,
  LedgerRow,
  SectionHeader,
  StatusBadge,
  type KpiStripItem,
} from "@/components/CivicPrimitives";
import DashboardAttendanceTrendLoader from "./DashboardAttendanceTrendLoader";
import StaffCourseClaimPanel from "./StaffCourseClaimPanel";
import {
  UserRole,
  type AttendanceTrendPoint,
  type ClaimableCourseItem,
  type TrendRange,
} from "@attendiq/shared";

type TrendDataByRange = Record<TrendRange, AttendanceTrendPoint[]>;

interface AdminOverviewResponse {
  scope: "admin" | "staff";
  data: {
    totals?: {
      students: number;
      lecturers: number;
      courses?: number;
      devices?: number;
      activeDevices?: number;
      sessions?: number;
    };
    attendance?: {
      formatted: string;
      numeric: number | null;
      present?: number;
      total?: number;
    };
    trendData?: TrendDataByRange;
    recentActivities?: Array<{
      id: number;
      category: string;
      action: string;
      details: string;
      timestamp: string | null;
    }>;
    courseOversight?: Array<{
      code: string;
      name: string;
      unit: number;
      semester: number;
      status: string;
      enrolledCount: number;
      sessionsCount: number;
      attendanceRate: number | null;
    }>;
    claimableCourses?: ClaimableCourseItem[];
    courses?: Array<{
      code: string;
      name: string;
      unit: number;
      semester: number;
      status: string;
      enrolledCount: number;
      sessionsCount: number;
      attendanceRate: number | null;
    }>;
    deviceCount?: number;
  };
}

const HAS_OVERVIEW_MODULES =
  MODULES.courses || MODULES.attendance || MODULES.devices || MODULES.activities;

export default function AdminOverviewPage() {
  const { user } = useAuth();
  const { data: res, loading, error } = useApi<AdminOverviewResponse | null>(
    () =>
      HAS_OVERVIEW_MODULES
        ? api.get<AdminOverviewResponse>("admin/dashboard/overview")
        : Promise.resolve(null),
    []
  );

  if (!HAS_OVERVIEW_MODULES) {
    const isAdmin = user?.roleId === UserRole.ADMIN;
    return (
      <div className="space-y-6">
        <SectionHeader
          headingLevel="h1"
          bordered
          eyebrow={isAdmin ? "Campus Governance" : "Faculty Portal"}
          folio={`TERM ${new Date().getFullYear()}`}
          title={isAdmin ? "Campus Overview" : "Teaching Overview"}
          subtitle="Your portal account is active."
        />
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No feature modules enabled"
          description="All campus and teaching modules are currently disabled for this workspace. You can still manage your profile and portal settings."
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-20 rounded-[8px] border border-border bg-surface animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-[8px] border border-border bg-surface animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !res) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-5 w-5" />}
        title="Unable to load overview"
        description={error || "Dashboard data is temporarily unavailable."}
      />
    );
  }

  const isAdmin = res.scope === "admin";
  const d = res.data;
  const rateNum = d.attendance?.numeric ?? null;
  const courseRows = d.courseOversight ?? d.courses ?? [];

  const kpiItems: KpiStripItem[] = [];
  if (isAdmin && d.totals?.students !== undefined) {
    kpiItems.push({
      label: "Total Students",
      value: d.totals.students,
      icon: <Users className="h-4 w-4" />,
    });
  } else if (!isAdmin && MODULES.courses) {
    kpiItems.push({
      label: "Assigned Courses",
      value: courseRows.length,
      icon: <BookOpen className="h-4 w-4" />,
    });
  }
  if (MODULES.attendance) {
    kpiItems.push({
      label: "Avg Attendance",
      value: d.attendance?.formatted ?? "—",
      delta:
        rateNum === null
          ? undefined
          : rateNum >= 75
            ? "≥ 75% mandate"
            : "Below 75%",
      tone:
        rateNum === null
          ? "default"
          : rateNum >= 75
            ? "present"
            : "late",
      icon: <ClipboardCheck className="h-4 w-4" />,
    });
  }
  if (isAdmin && MODULES.courses) {
    kpiItems.push({
      label: "Active Courses",
      value: d.totals?.courses ?? courseRows.length,
      icon: <CalendarClock className="h-4 w-4" />,
    });
  } else if (!isAdmin && MODULES.attendance) {
    kpiItems.push({
      label: "Sessions Held",
      value: d.totals?.sessions ?? 0,
      icon: <CalendarClock className="h-4 w-4" />,
    });
  }
  if (MODULES.devices) {
    kpiItems.push({
      label: "Authorized Devices",
      value: d.totals?.devices ?? d.deviceCount ?? 0,
      icon: <Smartphone className="h-4 w-4" />,
    });
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow={isAdmin ? "Campus Governance" : "Faculty Portal"}
        folio={`TERM ${new Date().getFullYear()}`}
        title={isAdmin ? "Campus Attendance Overview" : "Teaching Overview"}
        subtitle={
          isAdmin
            ? "Institution-wide enrollment, attendance compliance, and device telemetry."
            : "Manage assigned courses, live lecture check-ins, and student compliance."
        }
      />

      {kpiItems.length > 0 && <KpiStrip items={kpiItems} />}

      {MODULES.attendance && d.trendData && (
        <section className="ledger-surface p-5">
          <DashboardAttendanceTrendLoader initialDataByRange={d.trendData} />
        </section>
      )}

      {MODULES.courses &&
        !isAdmin &&
        d.claimableCourses &&
        d.claimableCourses.length > 0 && (
          <StaffCourseClaimPanel
            courses={d.claimableCourses}
            deviceCount={d.deviceCount ?? 0}
            canSelfAssign
          />
        )}

      {MODULES.courses && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-medium text-foreground">
              {isAdmin ? "Course Compliance Register" : "My Courses"}
            </h2>
            <Link
              href="/admin/courses"
              className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              <span>View all</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {courseRows.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No courses found"
              description="Create or claim a course to begin tracking lecture attendance."
            />
          ) : (
            <div className="ledger-surface divide-y divide-border overflow-hidden">
              {courseRows.slice(0, 8).map((c) => (
                <div
                  key={c.code}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-xs font-medium text-primary">
                        {c.code}
                      </span>
                      <StatusBadge status={c.status} size="sm" />
                    </div>
                    <Link
                      href={`/admin/courses/${encodeURIComponent(c.code)}`}
                      className="text-sm font-semibold text-foreground hover:text-primary block truncate mt-0.5"
                    >
                      {c.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {c.enrolledCount} students
                      {MODULES.attendance
                        ? ` · ${c.sessionsCount} sessions`
                        : ""}
                    </p>
                  </div>
                  {MODULES.attendance && (
                    <div className="w-full sm:w-44">
                      <ComplianceBar value={c.attendanceRate ?? 0} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {MODULES.activities &&
        d.recentActivities &&
        d.recentActivities.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-medium text-foreground">
                Recent System Activity
              </h2>
              <Link
                href="/admin/activities"
                className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
              >
                <span>Full log</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="ledger-surface divide-y divide-border overflow-hidden">
              {d.recentActivities.slice(0, 6).map((a) => (
                <LedgerRow
                  key={a.id}
                  accentTone="verified"
                  code={a.category}
                  title={a.action}
                  subtitle={a.details}
                  rightSlot={
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      {a.category === "Device Management" ? (
                        <Smartphone className="h-3.5 w-3.5" />
                      ) : a.category === "Course Management" ? (
                        <BookOpen className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      <ActivityIcon className="h-3 w-3 opacity-50" />
                    </span>
                  }
                />
              ))}
            </div>
          </section>
        )}
    </div>
  );
}
