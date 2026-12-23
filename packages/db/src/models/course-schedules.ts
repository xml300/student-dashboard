import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "../db";
import {
  courseSchedules,
  type CourseSchedule,
  type NewCourseSchedule,
} from "../db/schema";

export const CourseSchedules = {
  getAll: async () => {
    return await db
      .select()
      .from(courseSchedules)
      .orderBy(asc(courseSchedules.dayOfWeek), asc(courseSchedules.startTime));
  },

  getById: async (id: number) => {
    const [row] = await db
      .select()
      .from(courseSchedules)
      .where(eq(courseSchedules.id, id))
      .limit(1);
    return row ?? null;
  },

  getByCourseCode: async (courseCode: string) => {
    return await db
      .select()
      .from(courseSchedules)
      .where(eq(courseSchedules.courseCode, courseCode))
      .orderBy(asc(courseSchedules.dayOfWeek), asc(courseSchedules.startTime));
  },

  getByCourseCodes: async (courseCodes: string[]) => {
    if (courseCodes.length === 0) return [];
    return await db
      .select()
      .from(courseSchedules)
      .where(inArray(courseSchedules.courseCode, courseCodes))
      .orderBy(asc(courseSchedules.dayOfWeek), asc(courseSchedules.startTime));
  },

  getActiveAutoOpenForDay: async (dayOfWeek: number) => {
    return await db
      .select()
      .from(courseSchedules)
      .where(
        and(
          eq(courseSchedules.active, true),
          eq(courseSchedules.autoOpen, true),
          eq(courseSchedules.dayOfWeek, dayOfWeek)
        )
      );
  },

  create: async (data: NewCourseSchedule) => {
    const [created] = await db
      .insert(courseSchedules)
      .values(data)
      .returning();
    return created;
  },

  update: async (id: number, data: Partial<CourseSchedule>) => {
    const [updated] = await db
      .update(courseSchedules)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(courseSchedules.id, id))
      .returning();
    return updated ?? null;
  },

  delete: async (id: number) => {
    const [deleted] = await db
      .delete(courseSchedules)
      .where(eq(courseSchedules.id, id))
      .returning();
    return deleted ?? null;
  },
};
