import React, { createContext, useContext, useMemo } from "react";
import type { AppModuleKey } from "@attendiq/shared";
import type {
  AdminNavContribution,
  ComponentSlotContribution,
  ComponentSlotName,
  CourseExportColumnsContribution,
  CourseRosterColumnContribution,
  CourseTabContribution,
  ModuleManifest,
  ModuleRoute,
  NotificationPreferenceItem,
  SlotContextMap,
  StudentNavContribution,
} from "./moduleTypes";

interface SlotRegistryValue {
  modules: readonly ModuleManifest[];
  hasAnyModule: boolean;
  isEnabled: (id: AppModuleKey) => boolean;
  studentRoutes: ModuleRoute[];
  adminRoutes: ModuleRoute[];
  studentNav: StudentNavContribution[];
  adminNav: AdminNavContribution[];
  getComponentSlot: <K extends ComponentSlotName>(
    name: K
  ) => ComponentSlotContribution<K>[];
  studentCourseTabs: CourseTabContribution[];
  adminCourseTabs: CourseTabContribution[];
  adminCourseRosterColumns: CourseRosterColumnContribution[];
  adminCourseExportColumns: CourseExportColumnsContribution[];
  studentNotificationPreferences: NotificationPreferenceItem[];
}

const SlotRegistryContext = createContext<SlotRegistryValue | null>(null);

function byOrder<T extends { order?: number }>(a: T, b: T): number {
  return (a.order ?? 100) - (b.order ?? 100);
}

export function SlotProvider({
  modules,
  children,
}: {
  modules: readonly ModuleManifest[];
  children: React.ReactNode;
}) {
  const value = useMemo<SlotRegistryValue>(() => {
    const studentRoutes: ModuleRoute[] = [];
    const adminRoutes: ModuleRoute[] = [];
    const studentNav: StudentNavContribution[] = [];
    const adminNav: AdminNavContribution[] = [];
    const studentCourseTabs: CourseTabContribution[] = [];
    const adminCourseTabs: CourseTabContribution[] = [];
    const adminCourseRosterColumns: CourseRosterColumnContribution[] = [];
    const adminCourseExportColumns: CourseExportColumnsContribution[] = [];
    const studentNotificationPreferences: NotificationPreferenceItem[] = [];

    const componentSlots = new Map<
      ComponentSlotName,
      ComponentSlotContribution<any>[]
    >();

    for (const mod of modules) {
      if (mod.routes?.student) studentRoutes.push(...mod.routes.student);
      if (mod.routes?.admin) adminRoutes.push(...mod.routes.admin);
      if (mod.nav?.student) studentNav.push(...mod.nav.student);
      if (mod.nav?.admin) adminNav.push(...mod.nav.admin);

      const slots = mod.slots;
      if (!slots) continue;

      if (slots.studentCourseTabs) {
        studentCourseTabs.push(...slots.studentCourseTabs);
      }
      if (slots.adminCourseTabs) {
        adminCourseTabs.push(...slots.adminCourseTabs);
      }
      if (slots.adminCourseRosterColumns) {
        adminCourseRosterColumns.push(...slots.adminCourseRosterColumns);
      }
      if (slots.adminCourseExportColumns) {
        adminCourseExportColumns.push(...slots.adminCourseExportColumns);
      }
      if (slots.studentNotificationPreferences) {
        studentNotificationPreferences.push(
          ...slots.studentNotificationPreferences
        );
      }

      if (slots.components) {
        for (const [slotName, entries] of Object.entries(slots.components)) {
          if (!entries || entries.length === 0) continue;
          const key = slotName as ComponentSlotName;
          const existing = componentSlots.get(key) ?? [];
          existing.push(...entries);
          componentSlots.set(key, existing);
        }
      }
    }

    studentNav.sort(byOrder);
    adminNav.sort(byOrder);
    studentCourseTabs.sort(byOrder);
    adminCourseTabs.sort(byOrder);
    adminCourseRosterColumns.sort(byOrder);
    adminCourseExportColumns.sort(byOrder);
    studentNotificationPreferences.sort(byOrder);

    for (const [key, list] of componentSlots.entries()) {
      list.sort(byOrder);
      componentSlots.set(key, list);
    }

    const enabledSet = new Set(modules.map((m) => m.id));

    return {
      modules,
      hasAnyModule: modules.length > 0,
      isEnabled: (id: AppModuleKey) => enabledSet.has(id),
      studentRoutes,
      adminRoutes,
      studentNav,
      adminNav,
      getComponentSlot: <K extends ComponentSlotName>(name: K) =>
        (componentSlots.get(name) ?? []) as ComponentSlotContribution<K>[],
      studentCourseTabs,
      adminCourseTabs,
      adminCourseRosterColumns,
      adminCourseExportColumns,
      studentNotificationPreferences,
    };
  }, [modules]);

  return (
    <SlotRegistryContext.Provider value={value}>
      {children}
    </SlotRegistryContext.Provider>
  );
}

export function useSlotRegistry(): SlotRegistryValue {
  const ctx = useContext(SlotRegistryContext);
  if (!ctx) {
    throw new Error("useSlotRegistry must be used within a SlotProvider");
  }
  return ctx;
}

export function useComponentSlot<K extends ComponentSlotName>(
  name: K
): ComponentSlotContribution<K>[] {
  const registry = useSlotRegistry();
  return registry.getComponentSlot(name);
}

export function useHasSlot(name: ComponentSlotName): boolean {
  return useComponentSlot(name).length > 0;
}

export function Slot<K extends ComponentSlotName>({
  name,
  context,
  fallback = null,
}: {
  name: K;
  context: SlotContextMap[K];
  fallback?: React.ReactNode;
}) {
  const entries = useComponentSlot(name);
  if (entries.length === 0) {
    return <>{fallback}</>;
  }
  return (
    <>
      {entries.map((entry) => {
        const Component = entry.component;
        return <Component key={entry.id} {...context} />;
      })}
    </>
  );
}
