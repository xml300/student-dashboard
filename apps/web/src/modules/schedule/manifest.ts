import { lazy } from "react";
import { CalendarDays } from "lucide-react";
import type { ModuleManifest } from "@/lib/moduleTypes";
import {
  CourseNextSessionKpiWidget,
  StudentNextClassKpiWidget,
} from "@/modules/schedule/widgets/ScheduleWidgets";

const StudentSchedulePage = lazy(() => import("@/modules/schedule/pages/StudentSchedulePage"));
const AdminSchedulePage = lazy(() => import("@/modules/schedule/pages/AdminSchedulePage"));

export const scheduleManifest: ModuleManifest = {
  id: "schedule",
  routes: {
    student: [{ path: "/schedule", component: StudentSchedulePage }],
    admin: [{ path: "schedule", component: AdminSchedulePage }],
  },
  nav: {
    student: [
      {
        group: "Academics",
        name: "Schedule",
        shortName: "Schedule",
        href: "/schedule",
        icon: CalendarDays,
        order: 20,
        mobileBottomTab: true,
      },
    ],
    admin: [
      {
        scope: "both",
        adminGroup: "Academic Registry",
        staffGroup: "My Load",
        adminLabel: "Master Schedule",
        staffLabel: "My Schedule",
        label: "Schedule",
        shortLabel: "Schedule",
        href: "/admin/schedule",
        icon: CalendarDays,
        keywords: "timetable calendar schedule classes",
        order: 30,
        mobileTab: true,
      },
    ],
  },
  slots: {
    components: {
      "student.dashboard.kpis": [
        {
          id: "schedule.student.dashboard.nextClass",
          order: 30,
          component: StudentNextClassKpiWidget,
        },
      ],
      "courses.student.detail.kpis": [
        {
          id: "schedule.courses.student.nextSession",
          order: 20,
          component: CourseNextSessionKpiWidget,
        },
      ],
    },
    studentNotificationPreferences: [
      {
        key: "schedule.upcomingReminders",
        label: "Upcoming class reminders",
        description:
          "Remind me 15 minutes before a scheduled lecture begins.",
        defaultValue: true,
        order: 20,
      },
    ],
  },
};
