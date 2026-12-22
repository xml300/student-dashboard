import { lazy } from "react";
import { BarChart3 } from "lucide-react";
import type { ModuleManifest } from "@/lib/moduleTypes";
import {
  CourseReportHeaderAction,
  CourseSettingsReportSection,
} from "@/modules/reports/widgets/ReportWidgets";

const AdminReportsPage = lazy(() => import("@/modules/reports/pages/AdminReportsPage"));

export const reportsManifest: ModuleManifest = {
  id: "reports",
  routes: {
    admin: [{ path: "attendance-reports", component: AdminReportsPage }],
  },
  nav: {
    admin: [
      {
        scope: "both",
        adminGroup: "Academic Registry",
        staffGroup: "My Load",
        adminLabel: "Attendance Reports",
        staffLabel: "Course Reports",
        label: "Reports",
        shortLabel: "Reports",
        href: "/admin/attendance-reports",
        icon: BarChart3,
        keywords: "analytics export csv pdf compliance reports",
        order: 20,
        mobileTab: true,
      },
    ],
  },
  slots: {
    components: {
      "courses.admin.detail.headerActions": [
        {
          id: "reports.courses.admin.headerAction",
          order: 20,
          component: CourseReportHeaderAction,
        },
      ],
      "courses.admin.settings.actions": [
        {
          id: "reports.courses.admin.settingsAction",
          order: 10,
          component: CourseSettingsReportSection,
        },
      ],
    },
  },
};
