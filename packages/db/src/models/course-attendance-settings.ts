import { eq, inArray } from "drizzle-orm";
import {
  DEFAULT_ATTENDANCE_POLICY,
  type CheckInMethod,
  type CourseAttendancePolicy,
  type ExcusedPolicy,
} from "@attendiq/shared";
import { db } from "../db";
import {
  courseAttendanceSettings,
  type CourseAttendanceSetting,
} from "../db/schema";

function toPolicy(
  courseCode: string,
  row?: CourseAttendanceSetting
): CourseAttendancePolicy {
  if (!row) {
    return {
      courseCode,
      ...DEFAULT_ATTENDANCE_POLICY,
    };
  }
  return {
    courseCode: row.courseCode,
    lateWeight: Number.isFinite(row.lateWeight)
      ? row.lateWeight
      : DEFAULT_ATTENDANCE_POLICY.lateWeight,
    excusedPolicy: (row.excusedPolicy as ExcusedPolicy) || DEFAULT_ATTENDANCE_POLICY.excusedPolicy,
    defaultCheckInMethod:
      (row.defaultCheckInMethod as CheckInMethod) ||
      DEFAULT_ATTENDANCE_POLICY.defaultCheckInMethod,
    defaultDuration: row.defaultDuration ?? DEFAULT_ATTENDANCE_POLICY.defaultDuration,
    defaultLateAfterMinutes: row.defaultLateAfterMinutes ?? null,
  };
}

export const CourseAttendanceSettings = {
  getByCourseCode: async (courseCode: string): Promise<CourseAttendancePolicy> => {
    const [row] = await db
      .select()
      .from(courseAttendanceSettings)
      .where(eq(courseAttendanceSettings.courseCode, courseCode))
      .limit(1);
    return toPolicy(courseCode, row);
  },

  getMapByCourseCodes: async (
    courseCodes: string[]
  ): Promise<Map<string, CourseAttendancePolicy>> => {
    const map = new Map<string, CourseAttendancePolicy>();
    if (courseCodes.length === 0) return map;
    const rows = await db
      .select()
      .from(courseAttendanceSettings)
      .where(inArray(courseAttendanceSettings.courseCode, courseCodes));
    const byCode = new Map(rows.map((r) => [r.courseCode, r]));
    for (const code of courseCodes) {
      map.set(code, toPolicy(code, byCode.get(code)));
    }
    return map;
  },

  upsert: async (
    courseCode: string,
    patch: Partial<Omit<CourseAttendancePolicy, "courseCode">>
  ): Promise<CourseAttendancePolicy> => {
    const current = await CourseAttendanceSettings.getByCourseCode(courseCode);
    const merged = {
      courseCode,
      lateWeight: patch.lateWeight ?? current.lateWeight,
      excusedPolicy: patch.excusedPolicy ?? current.excusedPolicy,
      defaultCheckInMethod:
        patch.defaultCheckInMethod ?? current.defaultCheckInMethod,
      defaultDuration: patch.defaultDuration ?? current.defaultDuration,
      defaultLateAfterMinutes:
        patch.defaultLateAfterMinutes !== undefined
          ? patch.defaultLateAfterMinutes
          : current.defaultLateAfterMinutes,
    };

    const [saved] = await db
      .insert(courseAttendanceSettings)
      .values(merged)
      .onConflictDoUpdate({
        target: courseAttendanceSettings.courseCode,
        set: {
          lateWeight: merged.lateWeight,
          excusedPolicy: merged.excusedPolicy,
          defaultCheckInMethod: merged.defaultCheckInMethod,
          defaultDuration: merged.defaultDuration,
          defaultLateAfterMinutes: merged.defaultLateAfterMinutes,
          updatedAt: new Date(),
        },
      })
      .returning();

    return toPolicy(courseCode, saved);
  },
};
