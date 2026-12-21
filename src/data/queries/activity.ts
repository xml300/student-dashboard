import { desc, eq, inArray, or } from "drizzle-orm";
import { db } from "../db";
import { activities, courseAssignments } from "../db/schema";

export async function getAllActivitiesOrdered() {
  return await db
    .select()
    .from(activities)
    .orderBy(desc(activities.timestamp), desc(activities.createdAt));
}

export async function getAssignedCourseCodes(lecturerId: number) {
  const rows = await db
    .select({ courseCode: courseAssignments.courseCode })
    .from(courseAssignments)
    .where(eq(courseAssignments.assigneeId, lecturerId));
  return rows
    .map((r) => r.courseCode)
    .filter((c): c is string => Boolean(c));
}

export async function getScopedLecturerActivities(
  userId: number,
  courseCodes: string[]
) {
  const condition =
    courseCodes.length > 0
      ? or(
          eq(activities.userId, userId),
          inArray(activities.courseCode, courseCodes),
          inArray(activities.affectedItem, courseCodes)
        )
      : eq(activities.userId, userId);

  return await db
    .select()
    .from(activities)
    .where(condition)
    .orderBy(desc(activities.timestamp), desc(activities.createdAt));
}

export async function getScopedLecturerActivitiesByLecturerId(
  userId: number,
  lecturerId: number
) {
  const assignedSubquery = db
    .select({ courseCode: courseAssignments.courseCode })
    .from(courseAssignments)
    .where(eq(courseAssignments.assigneeId, lecturerId));

  return await db
    .select()
    .from(activities)
    .where(
      or(
        eq(activities.userId, userId),
        inArray(activities.courseCode, assignedSubquery),
        inArray(activities.affectedItem, assignedSubquery)
      )
    )
    .orderBy(desc(activities.timestamp), desc(activities.createdAt));
}
