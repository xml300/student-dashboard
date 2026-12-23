export enum AttendanceStatus {
  ABSENT = 0,
  PRESENT = 1,
  EXCUSED = 2,
  LATE = 3,
}

export type CheckInMethod = "ble" | "qr" | "manual";

export type SessionType = "lecture" | "lab" | "tutorial" | "exam";

export type ExcusedPolicy = "exclude" | "present" | "absent";

export type ExcuseStatus = "pending" | "approved" | "rejected";

export interface CourseAttendancePolicy {
  courseCode: string;
  lateWeight: number;
  excusedPolicy: ExcusedPolicy;
  defaultCheckInMethod: CheckInMethod;
  defaultDuration: number;
  defaultLateAfterMinutes: number | null;
}

export const DEFAULT_ATTENDANCE_POLICY: Omit<
  CourseAttendancePolicy,
  "courseCode"
> = {
  lateWeight: 0.5,
  excusedPolicy: "exclude",
  defaultCheckInMethod: "ble",
  defaultDuration: 30,
  defaultLateAfterMinutes: null,
};

export interface AttendanceCounts {
  present: number;
  late: number;
  excused: number;
  absent: number;
}

/**
 * Computes attendance rate in [0, 1] (or null when denominator is 0)
 * using configurable lateWeight and excusedPolicy.
 */
export function computeWeightedAttendanceRate(
  counts: AttendanceCounts,
  policy: Pick<CourseAttendancePolicy, "lateWeight" | "excusedPolicy"> = DEFAULT_ATTENDANCE_POLICY
): number | null {
  const total = counts.present + counts.late + counts.excused + counts.absent;
  const denominator =
    policy.excusedPolicy === "exclude" ? total - counts.excused : total;
  if (denominator <= 0) return null;

  const excusedCredit = policy.excusedPolicy === "present" ? counts.excused : 0;
  const numerator =
    counts.present + counts.late * policy.lateWeight + excusedCredit;
  return Math.max(0, Math.min(1, numerator / denominator));
}

export function countStatuses(records: Array<number | null | undefined>): AttendanceCounts {
  const counts: AttendanceCounts = { present: 0, late: 0, excused: 0, absent: 0 };
  for (const r of records) {
    if (r === AttendanceStatus.PRESENT) counts.present++;
    else if (r === AttendanceStatus.LATE) counts.late++;
    else if (r === AttendanceStatus.EXCUSED) counts.excused++;
    else counts.absent++;
  }
  return counts;
}
