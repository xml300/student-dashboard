import { lazy } from "react";
import { Activity, Clock } from "lucide-react";
import type { ModuleManifest } from "@/lib/moduleTypes";
import { AdminOverviewActivityFeed } from "@/modules/activities/widgets/ActivityWidgets";

const StudentActivitiesPage = lazy(
  () => import("@/modules/activities/pages/StudentActivitiesPage")
);
const AdminActivitiesPage = lazy(() => import("@/modules/activities/pages/AdminActivitiesPage"));

export const activitiesManifest: ModuleManifest = {
  id: "activities",
  routes: {
    student: [{ path: "/activities", component: StudentActivitiesPage }],
    admin: [{ path: "activities", component: AdminActivitiesPage }],
  },
  nav: {
    student: [
      {
        group: "Academics",
        name: "Activities",
        shortName: "Activity",
        href: "/activities",
        icon: Activity,
        order: 30,
        mobileBottomTab: true,
      },
    ],
    admin: [
      {
        scope: "both",
        adminGroup: "Infrastructure",
        staffGroup: "Classroom",
        adminLabel: "System Activity",
        staffLabel: "Activity Log",
        label: "Activity",
        href: "/admin/activities",
        icon: Clock,
        keywords: "activity feed events history log",
        order: 50,
      },
    ],
  },
  slots: {
    components: {
      "admin.overview.panels": [
        {
          id: "activities.admin.overview.feed",
          order: 30,
          component: AdminOverviewActivityFeed,
        },
      ],
    },
  },
};
