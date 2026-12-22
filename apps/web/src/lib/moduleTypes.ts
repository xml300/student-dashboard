import type React from "react";
import type { AppModuleKey } from "@attendiq/shared";

export type NavIconComponent = React.ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

export interface ModuleRoute {
  path: string;
  component: React.LazyExoticComponent<React.ComponentType<any>> | React.ComponentType<any>;
  adminOnly?: boolean;
}

export interface StudentNavContribution {
  group: "Overview" | "Academics" | "Account";
  name: string;
  shortName?: string;
  href: string;
  icon: NavIconComponent;
  exact?: boolean;
  order?: number;
  mobileBottomTab?: boolean;
  mobileDrawerSecondary?: boolean;
}

export interface AdminNavContribution {
  scope: "admin" | "staff" | "both";
  adminGroup?: "Governance" | "Academic Registry" | "Infrastructure" | "Account";
  staffGroup?: "Teaching" | "My Load" | "Classroom" | "Account";
  adminLabel?: string;
  staffLabel?: string;
  label: string;
  shortLabel?: string;
  href: string;
  icon: NavIconComponent;
  exact?: boolean;
  keywords?: string;
  order?: number;
  mobileTab?: boolean;
}

export interface NotificationPreferenceItem {
  key: string;
  label: string;
  description: string;
  defaultValue?: boolean;
  order?: number;
}

export interface CourseTabContribution {
  id: string;
  label: string;
  order?: number;
  component: React.ComponentType<{ courseId: string; isAdmin?: boolean }>;
}

export interface CourseRosterColumnContribution {
  id: string;
  header: string;
  align?: "left" | "center" | "right";
  order?: number;
  Cell: React.ComponentType<{ courseId: string; studentId: number }>;
  MobileBadge?: React.ComponentType<{ courseId: string; studentId: number }>;
}

export interface CourseExportColumnsContribution {
  id: string;
  order?: number;
  headers: string[];
  resolveRows: (
    courseIds: string[]
  ) => Promise<Record<string, Array<string | number | null | undefined>>>;
}

export interface SlotContextMap {
  // Student core pages
  "student.dashboard.kpis": Record<string, never>;
  "student.dashboard.hero": Record<string, never>;
  "student.dashboard.sections": Record<string, never>;
  "student.profile.stats": Record<string, never>;

  // Admin / Lecturer core pages
  "admin.overview.kpis": { isAdmin: boolean };
  "admin.overview.panels": { isAdmin: boolean };
  "admin.profile.stats": { isAdmin: boolean };
  "admin.settings.sections": { isAdmin: boolean };

  // Courses module host slots
  "courses.student.cardMeta": { courseId: string; courseStatus: string };
  "courses.student.detail.headerActions": { courseId: string };
  "courses.student.detail.kpis": { courseId: string };
  "courses.admin.list.kpis": { courseIds: string[]; isAdmin: boolean };
  "courses.admin.list.cardMeta": { courseId: string; layout: "grid" | "table" };
  "courses.admin.detail.headerActions": { courseId: string; isAdmin: boolean };
  "courses.admin.detail.overviewPanels": { courseId: string; isAdmin: boolean };
  "courses.admin.settings.actions": { courseId: string };
  "courses.admin.claim.badges": Record<string, never>;
}

export type ComponentSlotName = keyof SlotContextMap;

export interface ComponentSlotContribution<K extends ComponentSlotName> {
  id: string;
  order?: number;
  component: React.ComponentType<SlotContextMap[K]>;
}

export interface SlotContributions {
  components?: {
    [K in ComponentSlotName]?: ComponentSlotContribution<K>[];
  };
  studentCourseTabs?: CourseTabContribution[];
  adminCourseTabs?: CourseTabContribution[];
  adminCourseRosterColumns?: CourseRosterColumnContribution[];
  adminCourseExportColumns?: CourseExportColumnsContribution[];
  studentNotificationPreferences?: NotificationPreferenceItem[];
}

export interface ModuleManifest {
  id: AppModuleKey;
  routes?: {
    student?: ModuleRoute[];
    admin?: ModuleRoute[];
  };
  nav?: {
    student?: StudentNavContribution[];
    admin?: AdminNavContribution[];
  };
  slots?: SlotContributions;
}
