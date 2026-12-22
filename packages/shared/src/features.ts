export const APP_MODULES = [
  "attendance",
  "courses",
  "devices",
  "schedule",
  "activities",
  "reports",
  "auditLogs",
] as const;

export type AppModuleKey = (typeof APP_MODULES)[number];

export type ModuleFlagMap = Record<AppModuleKey, boolean>;

export const DEFAULT_MODULES: Readonly<ModuleFlagMap> = Object.freeze({
  attendance: true,
  courses: true,
  devices: true,
  schedule: true,
  activities: true,
  reports: true,
  auditLogs: true,
});

export interface AppModuleMetadata {
  label: string;
  description: string;
}

export const APP_MODULE_METADATA: Readonly<
  Record<AppModuleKey, AppModuleMetadata>
> = Object.freeze({
  attendance: {
    label: "Attendance",
    description:
      "Live lecture sessions, student check-ins, and attendance records.",
  },
  courses: {
    label: "Courses",
    description:
      "Course catalog, lecturer assignments, and student enrollments.",
  },
  devices: {
    label: "Authorized Devices",
    description:
      "Hardware device registration, verification, and telemetry callbacks.",
  },
  schedule: {
    label: "Schedule",
    description: "Student and staff class timetable views and session calendars.",
  },
  activities: {
    label: "Activities",
    description: "Recent platform activity feeds for students and staff.",
  },
  reports: {
    label: "Reports & Analytics",
    description: "Attendance trend analytics, summaries, and CSV exports.",
  },
  auditLogs: {
    label: "Audit Logs",
    description: "Immutable administrative and security audit trail viewer.",
  },
});

export interface FeatureFlagItem {
  key: AppModuleKey;
  label: string;
  description: string;
  compiledIn: boolean;
  enabled: boolean;
  updatedAt: string | null;
  updatedBy: { id: number; username: string } | null;
}

const VALID_MODULE_SET = new Set<string>(APP_MODULES);

export function isAppModuleKey(value: string): value is AppModuleKey {
  return VALID_MODULE_SET.has(value);
}

/**
 * Parses a JSON object env var (e.g. MODULES='{"devices":false,"reports":false}')
 * and merges it onto DEFAULT_MODULES. Throws early on invalid JSON, unknown keys,
 * or non-boolean values so misconfigurations are caught at build/boot time.
 */
export function parseModulesEnv(raw?: string): Readonly<ModuleFlagMap> {
  if (!raw || raw.trim().length === 0) {
    return DEFAULT_MODULES;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(
      `Invalid MODULES JSON in environment: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(
      'MODULES environment variable must be a JSON object, e.g. {"devices":false}'
    );
  }

  const merged: ModuleFlagMap = { ...DEFAULT_MODULES };

  for (const [key, value] of Object.entries(
    parsed as Record<string, unknown>
  )) {
    if (!VALID_MODULE_SET.has(key)) {
      throw new Error(
        `Unknown module key "${key}" in MODULES env. Valid keys: ${APP_MODULES.join(", ")}`
      );
    }
    if (typeof value !== "boolean") {
      throw new Error(
        `Module "${key}" in MODULES env must be a boolean (got ${typeof value})`
      );
    }
    merged[key as AppModuleKey] = value;
  }

  return Object.freeze(merged);
}
