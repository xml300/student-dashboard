import { lazy } from "react";
import { BookOpen } from "lucide-react";
import type { ModuleManifest } from "@/lib/moduleTypes";
import {
  AdminOverviewCoursesKpi,
  AdminOverviewCoursesPanel,
  AdminProfileCoursesStat,
  StudentCoursesKpiWidget,
  StudentDashboardCoursesSection,
  StudentProfileCoursesStat,
} from "@/modules/courses/widgets/CoursesWidgets";

const StudentCoursesPage = lazy(() => import("@/modules/courses/pages/StudentCoursesPage"));
const StudentCourseDetailPage = lazy(
  () => import("@/modules/courses/pages/StudentCourseDetailPage")
);
const AdminCoursesPage = lazy(() => import("@/modules/courses/pages/AdminCoursesPage"));
const AdminCourseDetailPage = lazy(
  () => import("@/modules/courses/pages/AdminCourseDetailPage")
);
const AdminCourseStudentDetailPage = lazy(
  () => import("@/modules/courses/pages/AdminCourseStudentDetailPage")
);

export const coursesManifest: ModuleManifest = {
  id: "courses",
  routes: {
    student: [
      { path: "/courses", component: StudentCoursesPage },
      { path: "/courses/:courseId", component: StudentCourseDetailPage },
    ],
    admin: [
      { path: "courses", component: AdminCoursesPage },
      { path: "courses/:courseId", component: AdminCourseDetailPage },
      { path: "courses/:courseId/students", component: AdminCourseDetailPage },
      {
        path: "courses/:courseId/students/:studentId",
        component: AdminCourseStudentDetailPage,
      },
    ],
  },
  nav: {
    student: [
      {
        group: "Academics",
        name: "Courses",
        shortName: "Courses",
        href: "/courses",
        icon: BookOpen,
        order: 10,
        mobileBottomTab: true,
      },
    ],
    admin: [
      {
        scope: "both",
        adminGroup: "Academic Registry",
        staffGroup: "My Load",
        adminLabel: "All Courses",
        staffLabel: "My Courses",
        label: "Courses",
        shortLabel: "Courses",
        href: "/admin/courses",
        icon: BookOpen,
        keywords: "courses catalog registry curriculum enrollment roster",
        order: 10,
        mobileTab: true,
      },
    ],
  },
  slots: {
    components: {
      "student.dashboard.kpis": [
        {
          id: "courses.student.dashboard.kpi",
          order: 20,
          component: StudentCoursesKpiWidget,
        },
      ],
      "student.dashboard.sections": [
        {
          id: "courses.student.dashboard.list",
          order: 10,
          component: StudentDashboardCoursesSection,
        },
      ],
      "student.profile.stats": [
        {
          id: "courses.student.profile.stat",
          order: 10,
          component: StudentProfileCoursesStat,
        },
      ],
      "admin.overview.kpis": [
        {
          id: "courses.admin.overview.kpi",
          order: 10,
          component: AdminOverviewCoursesKpi,
        },
      ],
      "admin.overview.panels": [
        {
          id: "courses.admin.overview.panel",
          order: 20,
          component: AdminOverviewCoursesPanel,
        },
      ],
      "admin.profile.stats": [
        {
          id: "courses.admin.profile.stat",
          order: 10,
          component: AdminProfileCoursesStat,
        },
      ],
    },
  },
};
