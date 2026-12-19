import { db } from "@/data/db";
import {
  attendanceRecords,
  authorizedDevices,
  students,
  users,
  activities,
} from "@/data/db/schema";
import { avg, count, countDistinct, eq, desc } from "drizzle-orm";
import { createApiHandler, apiSuccess } from "@/lib/api/handler";

export const GET = createApiHandler(async () => {
  const [dashboardData] = await db
    .select({
      numStudents: countDistinct(students.id),
      attendanceRate: avg(attendanceRecords.record),
    })
    .from(users)
    .innerJoin(students, eq(students.userId, users.id))
    .leftJoin(attendanceRecords, eq(attendanceRecords.studentId, students.id));

  const [deviceData] = await db
    .select({
      numDevices: count(authorizedDevices.id),
    })
    .from(users)
    .leftJoin(authorizedDevices, eq(authorizedDevices.userId, users.id))
    .where(eq(users.id, 1));

  const recentActivities = await db
    .select()
    .from(activities)
    .orderBy(desc(activities.createdAt))
    .limit(10);

  return apiSuccess({
    numStudents: dashboardData.numStudents,
    attendanceRecords: dashboardData.attendanceRate,
    numDevices: deviceData.numDevices,
    activities: recentActivities,
  });
});
