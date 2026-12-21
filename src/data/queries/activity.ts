import { desc, eq } from "drizzle-orm";
import { db } from "../db";
import { activities, courseAssignments } from "../db/schema";

export async function getAllActivitiesOrdered() {
  return await db
    .select()
    .from(activities)
    .orderBy(desc(activities.timestamp));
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
