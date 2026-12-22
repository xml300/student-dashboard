import { lazy } from "react";
import { Smartphone } from "lucide-react";
import type { ModuleManifest } from "@/lib/moduleTypes";
import {
  AdminOverviewDeviceKpi,
  AdminProfileDeviceStat,
  ClaimDeviceReadinessBadge,
  StudentDeviceKpiWidget,
  StudentProfileDeviceStat,
} from "@/modules/devices/widgets/DeviceWidgets";

const StudentDevicePage = lazy(() => import("@/modules/devices/pages/StudentDevicePage"));
const AdminDevicesPage = lazy(() => import("@/modules/devices/pages/AdminDevicesPage"));
const AdminDeviceDetailPage = lazy(
  () => import("@/modules/devices/pages/AdminDeviceDetailPage")
);

export const devicesManifest: ModuleManifest = {
  id: "devices",
  routes: {
    student: [{ path: "/device", component: StudentDevicePage }],
    admin: [
      { path: "devices", component: AdminDevicesPage },
      { path: "devices/:deviceId", component: AdminDeviceDetailPage },
    ],
  },
  nav: {
    student: [
      {
        group: "Account",
        name: "Authorized Device",
        shortName: "Device",
        href: "/device",
        icon: Smartphone,
        order: 80,
        mobileDrawerSecondary: true,
      },
    ],
    admin: [
      {
        scope: "both",
        adminGroup: "Infrastructure",
        staffGroup: "Classroom",
        adminLabel: "Campus Devices",
        staffLabel: "My Devices",
        label: "Devices",
        href: "/admin/devices",
        icon: Smartphone,
        keywords: "hardware beacons phones laptops authorized devices",
        order: 40,
      },
    ],
  },
  slots: {
    components: {
      "student.dashboard.kpis": [
        {
          id: "devices.student.dashboard.kpi",
          order: 40,
          component: StudentDeviceKpiWidget,
        },
      ],
      "student.profile.stats": [
        {
          id: "devices.student.profile.stat",
          order: 30,
          component: StudentProfileDeviceStat,
        },
      ],
      "admin.overview.kpis": [
        {
          id: "devices.admin.overview.kpi",
          order: 30,
          component: AdminOverviewDeviceKpi,
        },
      ],
      "admin.profile.stats": [
        {
          id: "devices.admin.profile.stat",
          order: 30,
          component: AdminProfileDeviceStat,
        },
      ],
      "courses.admin.claim.badges": [
        {
          id: "devices.courses.claim.badge",
          order: 10,
          component: ClaimDeviceReadinessBadge,
        },
      ],
    },
    studentNotificationPreferences: [
      {
        key: "devices.authorizationAlerts",
        label: "Device authorization alerts",
        description:
          "Notify me when my authorized device status changes or requires re-verification.",
        defaultValue: true,
        order: 30,
      },
    ],
  },
};
