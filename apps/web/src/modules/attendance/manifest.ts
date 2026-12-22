import { lazy } from "react";
import type { ModuleManifest } from "@/lib/moduleTypes";
import {
  StudentAttendanceHeroWidget,
  StudentAttendanceKpiWidget,
  StudentCourseAttendanceKpi,
  StudentCourseAttendanceMeta,
  StudentCourseAttendanceTab,
  StudentCourseCheckInAction,
  StudentCourseSessionsTab,
  StudentProfileAttendanceStat,
  StudentRecentAttendanceWidget,
} from "@/modules/attendance/widgets/StudentAttendanceWidgets";
import {
  AdminAttendanceKpiWidget,
  AdminAttendanceTrendPanel,
  AdminCourseAttendanceMeta,
  AdminCourseAttendanceOverviewPanel,
  AdminCourseLiveSessionAction,
  AdminCoursesAttendanceKpis,
  AdminCourseSessionsTab,
  AdminProfileSessionsStat,
  resolveAdminCourseAttendanceExportRows,
  RosterAttendedCell,
  RosterRateCell,
} from "@/modules/attendance/widgets/AdminAttendanceWidgets";

const StudentAttendancePage = lazy(
  () => import("@/modules/attendance/pages/StudentAttendancePage")
);
const AdminCourseAttendancePage = lazy(
  () => import("@/modules/attendance/pages/AdminCourseAttendancePage")
);
const AdminCourseSessionsPage = lazy(
  () => import("@/modules/attendance/pages/AdminCourseSessionsPage")
);
const AdminCourseSessionDetailPage = lazy(
  () => import("@/modules/attendance/pages/AdminCourseSessionDetailPage")
);

export const attendanceManifest: ModuleManifest = {
  id: "attendance",
  routes: {
    student: [
      { path: "/attendance/:sessionId", component: StudentAttendancePage },
    ],
    admin: [
      {
        path: "courses/:courseId/attendance",
        component: AdminCourseAttendancePage,
      },
      {
        path: "courses/:courseId/sessions/:sessionId",
        component: AdminCourseSessionDetailPage,
      },
      {
        path: "courses/:courseId/sessions",
        component: AdminCourseSessionsPage,
      },
    ],
  },
  slots: {
    components: {
      "student.dashboard.kpis": [
        {
          id: "attendance.student.dashboard.kpi",
          order: 10,
          component: StudentAttendanceKpiWidget,
        },
      ],
      "student.dashboard.hero": [
        {
          id: "attendance.student.dashboard.hero",
          order: 10,
          component: StudentAttendanceHeroWidget,
        },
      ],
      "student.dashboard.sections": [
        {
          id: "attendance.student.dashboard.recent",
          order: 20,
          component: StudentRecentAttendanceWidget,
        },
      ],
      "student.profile.stats": [
        {
          id: "attendance.student.profile.stat",
          order: 20,
          component: StudentProfileAttendanceStat,
        },
      ],
      "admin.overview.kpis": [
        {
          id: "attendance.admin.overview.kpi",
          order: 20,
          component: AdminAttendanceKpiWidget,
        },
      ],
      "admin.overview.panels": [
        {
          id: "attendance.admin.overview.trend",
          order: 10,
          component: AdminAttendanceTrendPanel,
        },
      ],
      "admin.profile.stats": [
        {
          id: "attendance.admin.profile.sessions",
          order: 20,
          component: AdminProfileSessionsStat,
        },
      ],
      "courses.student.cardMeta": [
        {
          id: "attendance.courses.student.cardMeta",
          order: 10,
          component: StudentCourseAttendanceMeta,
        },
      ],
      "courses.student.detail.headerActions": [
        {
          id: "attendance.courses.student.checkIn",
          order: 10,
          component: StudentCourseCheckInAction,
        },
      ],
      "courses.student.detail.kpis": [
        {
          id: "attendance.courses.student.kpi",
          order: 10,
          component: StudentCourseAttendanceKpi,
        },
      ],
      "courses.admin.list.kpis": [
        {
          id: "attendance.courses.admin.list.kpis",
          order: 10,
          component: AdminCoursesAttendanceKpis,
        },
      ],
      "courses.admin.list.cardMeta": [
        {
          id: "attendance.courses.admin.list.cardMeta",
          order: 10,
          component: AdminCourseAttendanceMeta,
        },
      ],
      "courses.admin.detail.headerActions": [
        {
          id: "attendance.courses.admin.detail.liveRoll",
          order: 10,
          component: AdminCourseLiveSessionAction,
        },
      ],
      "courses.admin.detail.overviewPanels": [
        {
          id: "attendance.courses.admin.detail.overview",
          order: 10,
          component: AdminCourseAttendanceOverviewPanel,
        },
      ],
    },
    studentCourseTabs: [
      {
        id: "attendance",
        label: "Attendance",
        order: 10,
        component: StudentCourseAttendanceTab,
      },
      {
        id: "sessions",
        label: "Sessions",
        order: 20,
        component: StudentCourseSessionsTab,
      },
    ],
    adminCourseTabs: [
      {
        id: "sessions",
        label: "Sessions",
        order: 10,
        component: AdminCourseSessionsTab,
      },
    ],
    adminCourseRosterColumns: [
      {
        id: "attendance.attended",
        header: "Attended",
        align: "center",
        order: 10,
        Cell: RosterAttendedCell,
      },
      {
        id: "attendance.rate",
        header: "Rate",
        align: "center",
        order: 20,
        Cell: RosterRateCell,
      },
    ],
    adminCourseExportColumns: [
      {
        id: "attendance.export",
        order: 10,
        headers: ["Recorded Sessions", "Attendance Rate (%)"],
        resolveRows: resolveAdminCourseAttendanceExportRows,
      },
    ],
    studentNotificationPreferences: [
      {
        key: "attendance.checkInAlerts",
        label: "Live check-in alerts",
        description:
          "Notify me when a lecturer opens an attendance check-in window.",
        defaultValue: true,
        order: 10,
      },
      {
        key: "attendance.thresholdWarnings",
        label: "Attendance threshold warnings",
        description:
          "Warn me if my attendance in any course drops near the 75% threshold.",
        defaultValue: true,
        order: 20,
      },
    ],
  },
};
