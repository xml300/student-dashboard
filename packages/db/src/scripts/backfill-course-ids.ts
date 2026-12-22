import { and, count, eq } from "drizzle-orm";
import {
  COURSE_ID_MAX_LENGTH,
  isCanonicalCourseId,
  logger,
  normalizeCourseId,
} from "@attendiq/shared";
import { db, pool } from "../db";
import {
  activities,
  auditLogs,
  courseAssignments,
  courses,
  lectureSessions,
  studentEnrollments,
} from "../db/schema";

const DRY_RUN = process.argv.includes("--dry-run");

const LEGACY_COURSE_MAP: Record<string, string> = {
  CSC101: "csc-101",
  CSC201: "csc-201",
  CSC302: "csc-302",
  CSC305: "csc-305",
  CSC401: "csc-401",
};

async function main() {
  logger.info(
    DRY_RUN
      ? "Running course ID backfill in DRY-RUN mode (no changes will be written)."
      : "Running course ID backfill..."
  );

  const allCourses = await db.select().from(courses);
  const legacyCourses = allCourses.filter((c) => !isCanonicalCourseId(c.code));

  if (legacyCourses.length === 0) {
    logger.info("All course codes are already canonical. Nothing to do.");
    return;
  }

  logger.info(
    `Found ${legacyCourses.length} non-canonical course(s) out of ${allCourses.length} total.`
  );

  const existingCodes = new Set(allCourses.map((c) => c.code));
  const plannedTargets = new Map<string, string>();

  let migrated = 0;
  let merged = 0;
  let skipped = 0;

  for (const legacy of legacyCourses) {
    const oldCode = legacy.code;
    const targetCode = LEGACY_COURSE_MAP[oldCode] ?? normalizeCourseId(oldCode);

    if (!isCanonicalCourseId(targetCode)) {
      logger.warn(
        `Skipping "${oldCode}": normalized value "${targetCode}" is invalid (must be 1-${COURSE_ID_MAX_LENGTH} chars matching ^[a-z0-9]+(?:-[a-z0-9]+)*$).`
      );
      skipped += 1;
      continue;
    }

    const priorSource = plannedTargets.get(targetCode);
    if (priorSource) {
      logger.info(
        `Note: both "${priorSource}" and "${oldCode}" normalize to "${targetCode}" and will be merged.`
      );
    } else {
      plannedTargets.set(targetCode, oldCode);
    }

    const targetAlreadyExists = existingCodes.has(targetCode);

    const [sessionCount, assignmentCount, enrollmentCount, activityCount, auditCount] =
      await Promise.all([
        db
          .select({ value: count() })
          .from(lectureSessions)
          .where(eq(lectureSessions.courseCode, oldCode))
          .then((r) => r[0]?.value ?? 0),
        db
          .select({ value: count() })
          .from(courseAssignments)
          .where(eq(courseAssignments.courseCode, oldCode))
          .then((r) => r[0]?.value ?? 0),
        db
          .select({ value: count() })
          .from(studentEnrollments)
          .where(eq(studentEnrollments.courseCode, oldCode))
          .then((r) => r[0]?.value ?? 0),
        db
          .select({ value: count() })
          .from(activities)
          .where(eq(activities.courseCode, oldCode))
          .then((r) => r[0]?.value ?? 0),
        db
          .select({ value: count() })
          .from(auditLogs)
          .where(
            and(
              eq(auditLogs.entityType, "course"),
              eq(auditLogs.entityId, oldCode)
            )
          )
          .then((r) => r[0]?.value ?? 0),
      ]);

    const action = targetAlreadyExists ? "MERGE into existing" : "RENAME to";
    logger.info(
      `  ${oldCode} -> ${action} ${targetCode} ` +
        `(sessions: ${sessionCount}, assignments: ${assignmentCount}, enrollments: ${enrollmentCount}, activities: ${activityCount}, auditLogs: ${auditCount})`
    );

    if (DRY_RUN) {
      if (targetAlreadyExists) merged += 1;
      else migrated += 1;
      existingCodes.add(targetCode);
      continue;
    }

    await db.transaction(async (tx) => {
      if (!targetAlreadyExists) {
        await tx.insert(courses).values({
          code: targetCode,
          name: legacy.name,
          desc: legacy.desc,
          unit: legacy.unit,
          semester: legacy.semester,
          status: legacy.status,
          createdAt: legacy.createdAt,
          updatedAt: legacy.updatedAt,
        });
      }

      // Repoint lecture sessions
      await tx
        .update(lectureSessions)
        .set({ courseCode: targetCode })
        .where(eq(lectureSessions.courseCode, oldCode));

      // Repoint course assignments without creating duplicate (assigneeId, courseCode) pairs
      const existingAssignees = new Set(
        (
          await tx
            .select({ assigneeId: courseAssignments.assigneeId })
            .from(courseAssignments)
            .where(eq(courseAssignments.courseCode, targetCode))
        ).map((r) => r.assigneeId)
      );
      const oldAssignments = await tx
        .select()
        .from(courseAssignments)
        .where(eq(courseAssignments.courseCode, oldCode));
      for (const row of oldAssignments) {
        if (existingAssignees.has(row.assigneeId)) {
          await tx
            .delete(courseAssignments)
            .where(eq(courseAssignments.id, row.id));
        } else {
          await tx
            .update(courseAssignments)
            .set({ courseCode: targetCode })
            .where(eq(courseAssignments.id, row.id));
          existingAssignees.add(row.assigneeId);
        }
      }

      // Repoint student enrollments without creating duplicate (studentId, courseCode) pairs
      const existingStudents = new Set(
        (
          await tx
            .select({ studentId: studentEnrollments.studentId })
            .from(studentEnrollments)
            .where(eq(studentEnrollments.courseCode, targetCode))
        ).map((r) => r.studentId)
      );
      const oldEnrollments = await tx
        .select()
        .from(studentEnrollments)
        .where(eq(studentEnrollments.courseCode, oldCode));
      for (const row of oldEnrollments) {
        if (existingStudents.has(row.studentId)) {
          await tx
            .delete(studentEnrollments)
            .where(eq(studentEnrollments.id, row.id));
        } else {
          await tx
            .update(studentEnrollments)
            .set({ courseCode: targetCode })
            .where(eq(studentEnrollments.id, row.id));
          existingStudents.add(row.studentId);
        }
      }

      // Repoint activities (and affectedItem when it matches the old code)
      await tx
        .update(activities)
        .set({ courseCode: targetCode })
        .where(eq(activities.courseCode, oldCode));
      await tx
        .update(activities)
        .set({ affectedItem: targetCode })
        .where(eq(activities.affectedItem, oldCode));

      // Repoint course audit log entries
      await tx
        .update(auditLogs)
        .set({ entityId: targetCode })
        .where(
          and(
            eq(auditLogs.entityType, "course"),
            eq(auditLogs.entityId, oldCode)
          )
        );

      // Remove legacy course row
      await tx.delete(courses).where(eq(courses.code, oldCode));
    });

    if (targetAlreadyExists) merged += 1;
    else migrated += 1;
    existingCodes.add(targetCode);
    existingCodes.delete(oldCode);
  }

  logger.info(
    `Backfill ${DRY_RUN ? "dry-run " : ""}complete: ${migrated} renamed, ${merged} merged, ${skipped} skipped.`
  );
}

main()
  .catch((err) => {
    logger.error("Course ID backfill failed", { err });
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
