import {
  UsersIcon,
  ClipboardDocumentCheckIcon,
  DevicePhoneMobileIcon,
  CheckCircleIcon,
  EyeIcon,
  BookOpenIcon,
  ArrowUpRightIcon,
  ChartBarIcon,
  ClockIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import DashboardAttendanceTrendLoader from "./DashboardAttendanceTrendLoader";
import { Activity } from "@/types/data";
import { db } from "@/data/db";
import { countDistinct, avg, eq, count, desc } from "drizzle-orm";
import {
  activities,
  students,
  attendanceRecords,
  users,
  lecturers,
  authorizedDevices,
} from "@/data/db/schema";

interface DashboardData {
  numStudents: number;
  attendanceRecords: string | null;
  numDevices: number;
  activities: ExtenActivity[];
}

type ExtenActivity = Omit<Activity, "timestamp"> & {
  timestamp: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

async function getDashboardData(): Promise<DashboardData> {
  const [dashboardData] = await db
    .select({
      numStudents: countDistinct(students.id),
      attendanceRate: avg(attendanceRecords.record),
    })
    .from(users)
    .innerJoin(students, eq(students.userId, users.id))
    .innerJoin(attendanceRecords, eq(attendanceRecords.studentId, students.id));

  const [deviceData] = await db
    .select({
      numDevices: count(authorizedDevices.id),
    })
    .from(users)
    .innerJoin(lecturers, eq(lecturers.userId, users.id))
    .leftJoin(authorizedDevices, eq(authorizedDevices.userId, lecturers.userId))
    .where(eq(lecturers.id, 1));

  const recentActivities = await db
    .select()
    .from(activities)
    .orderBy(desc(activities.createdAt))
    .limit(6);

  return {
    numStudents: dashboardData?.numStudents ?? 0,
    attendanceRecords: dashboardData?.attendanceRate ?? null,
    numDevices: deviceData?.numDevices ?? 0,
    activities: recentActivities.map((activity) => ({
      ...activity,
      timestamp: activity.timestamp,
    })),
  };
}

function getActivityMeta(category: string) {
  switch (category) {
    case "Device Management":
      return {
        icon: <DevicePhoneMobileIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />,
        bg: "bg-blue-500/10",
        pill: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
      };
    case "User Management":
      return {
        icon: <UsersIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />,
        bg: "bg-emerald-500/10",
        pill: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
      };
    case "Course Management":
      return {
        icon: <BookOpenIcon className="h-4 w-4 text-teal-600 dark:text-teal-400" />,
        bg: "bg-teal-500/10",
        pill: "bg-teal-500/10 text-teal-700 dark:text-teal-400",
      };
    case "Reporting":
      return {
        icon: <EyeIcon className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
        bg: "bg-amber-500/10",
        pill: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
      };
    default:
      return {
        icon: <CheckCircleIcon className="h-4 w-4 text-muted-foreground" />,
        bg: "bg-surface-subtle",
        pill: "bg-surface-subtle text-muted-foreground",
      };
  }
}

const UPCOMING_CLASSES = [
  {
    code: "CS",
    name: "Computer Science 202",
    time: "10:00 AM – 11:30 AM",
    status: "Ready",
    statusStyle: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    tileStyle: "bg-blue-600/10 text-blue-700 dark:text-blue-400 border-blue-500/20",
  },
  {
    code: "DB",
    name: "Database Systems",
    time: "1:00 PM – 2:30 PM",
    status: "Device Check",
    statusStyle: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
    tileStyle: "bg-teal-600/10 text-teal-700 dark:text-teal-400 border-teal-500/20",
  },
  {
    code: "AI",
    name: "Artificial Intelligence",
    time: "3:00 PM – 4:30 PM",
    status: "Ready",
    statusStyle: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    tileStyle: "bg-amber-600/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
  },
  {
    code: "SE",
    name: "Software Engineering",
    time: "Tomorrow, 9:00 AM",
    status: "Upcoming",
    statusStyle: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
    tileStyle: "bg-indigo-600/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/20",
  },
];

export default async function HomePage() {
  const data = await getDashboardData();
  const numericRate = data.attendanceRecords ? parseFloat(data.attendanceRecords) * 100 : null;
  const attendanceRate = numericRate !== null ? numericRate.toFixed(1) : "N/A";
  const meetsTarget = numericRate !== null && numericRate >= 75;

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Overview
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time snapshot of student enrollment, attendance performance, and connected hardware.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/attendance-reports"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border-color bg-card-background text-sm font-medium text-foreground hover:bg-surface-subtle transition-colors"
          >
            <ChartBarIcon className="h-4 w-4 text-muted-foreground" />
            Reports
          </Link>
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-primary-accent text-white text-sm font-medium hover:brightness-105 shadow-sm shadow-primary-accent/20 transition-all"
          >
            <BookOpenIcon className="h-4 w-4" />
            Manage Courses
          </Link>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Total Students */}
        <div className="admin-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Students
            </span>
            <div className="h-9 w-9 rounded-lg bg-primary-accent/10 text-primary-accent flex items-center justify-center">
              <UsersIcon className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-foreground">
              {data.numStudents.toLocaleString()}
            </span>
            <Link
              href="/admin/courses"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary-accent hover:underline"
            >
              View roster
              <ArrowUpRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Active students with recorded attendance
          </p>
        </div>

        {/* Average Attendance */}
        <div className="admin-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Average Attendance
            </span>
            <div className="h-9 w-9 rounded-lg bg-secondary-accent/10 text-secondary-accent flex items-center justify-center">
              <ClipboardDocumentCheckIcon className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-foreground">
              {attendanceRate}
              {numericRate !== null && <span className="text-xl text-muted-foreground ml-0.5">%</span>}
            </span>
            {numericRate !== null && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                  meetsTarget
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                }`}
              >
                {meetsTarget ? "Above 75% target" : "Below 75% target"}
              </span>
            )}
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                meetsTarget ? "bg-emerald-500" : "bg-amber-500"
              }`}
              style={{ width: `${Math.min(100, Math.max(0, numericRate ?? 0))}%` }}
            />
          </div>
        </div>

        {/* Connected Devices */}
        <div className="admin-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Connected Devices
            </span>
            <div className="h-9 w-9 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <DevicePhoneMobileIcon className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-foreground">
              {data.numDevices}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              All online
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>Authorized attendance terminals</span>
            <Link href="/admin/devices" className="text-primary-accent hover:underline font-medium">
              Manage
            </Link>
          </div>
        </div>
      </div>

      {/* Main Analytics + Upcoming Classes Bento */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 admin-card p-5 sm:p-6 flex flex-col">
          <DashboardAttendanceTrendLoader />
        </div>

        <div className="lg:col-span-4 admin-card p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-foreground">Upcoming Classes</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Next scheduled sessions</p>
            </div>
            <Link
              href="/admin/schedule"
              className="text-xs font-medium text-primary-accent hover:underline"
            >
              Full schedule
            </Link>
          </div>

          <ul className="divide-y divide-border-color flex-1">
            {UPCOMING_CLASSES.map((item) => (
              <li
                key={item.code}
                className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-10 w-10 rounded-lg border font-mono text-xs font-bold flex items-center justify-center shrink-0 ${item.tileStyle}`}
                  >
                    {item.code}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{item.name}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <ClockIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.time}</span>
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 text-[11px] font-medium px-2.5 py-0.5 rounded-full ${item.statusStyle}`}
                >
                  {item.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Recent Activities */}
      <div className="admin-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-border-color flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">Recent Activity</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Latest administrative events across courses, devices, and reports
            </p>
          </div>
          <Link
            href="/admin/activities"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary-accent hover:underline"
          >
            View all
            <ArrowUpRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>

        <ul className="divide-y divide-border-color">
          {Array.isArray(data.activities) && data.activities.length > 0 ? (
            data.activities.slice(0, 5).map((activity) => {
              const meta = getActivityMeta(activity.category);
              const timestampStr =
                activity.timestamp instanceof Date
                  ? activity.timestamp.toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : activity.timestamp || "";

              return (
                <li
                  key={activity.id}
                  className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-subtle/50 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${meta.bg}`}
                    >
                      {meta.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {activity.action}
                        {activity.affectedItem && (
                          <span className="text-muted-foreground font-normal">
                            {" "}
                            · {activity.affectedItem}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                        {activity.details}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:shrink-0 pl-12 sm:pl-0">
                    <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${meta.pill}`}>
                      {activity.category}
                    </span>
                    {timestampStr && (
                      <span className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                        {timestampStr}
                      </span>
                    )}
                  </div>
                </li>
              );
            })
          ) : (
            <li className="px-6 py-10 text-center text-sm text-muted-foreground">
              No recent activities recorded yet.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
