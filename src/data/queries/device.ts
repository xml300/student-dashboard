import { desc, eq } from "drizzle-orm";
import { db } from "../db";
import {
  activities,
  authorizedDevices,
  courseAssignments,
  courses,
  lectureSessions,
  roles,
  users,
} from "../db/schema";

export async function getAuthorizedDevicesWithOwner(userId?: number) {
  const baseQuery = db
    .select({
      id: authorizedDevices.id,
      userId: authorizedDevices.userId,
      uuid: authorizedDevices.uuid,
      type: authorizedDevices.type,
      status: authorizedDevices.status,
      authorizedAt: authorizedDevices.authorizedAt,
      updatedAt: authorizedDevices.updatedAt,
      ownerName: users.username,
      ownerRoleId: users.roleId,
      ownerRoleName: roles.name,
    })
    .from(authorizedDevices)
    .leftJoin(users, eq(authorizedDevices.userId, users.id))
    .leftJoin(roles, eq(users.roleId, roles.id));

  if (userId !== undefined) {
    return await baseQuery.where(eq(authorizedDevices.userId, userId));
  }
  return await baseQuery;
}

export async function getAuthorizedDeviceWithOwnerById(deviceId: number) {
  const [row] = await db
    .select({
      id: authorizedDevices.id,
      userId: authorizedDevices.userId,
      uuid: authorizedDevices.uuid,
      type: authorizedDevices.type,
      status: authorizedDevices.status,
      authorizedAt: authorizedDevices.authorizedAt,
      updatedAt: authorizedDevices.updatedAt,
      ownerName: users.username,
      ownerRoleId: users.roleId,
      ownerRoleName: roles.name,
    })
    .from(authorizedDevices)
    .leftJoin(users, eq(authorizedDevices.userId, users.id))
    .leftJoin(roles, eq(users.roleId, roles.id))
    .where(eq(authorizedDevices.id, deviceId))
    .limit(1);

  return row ?? null;
}

export async function getStaffDevicesApi(userId: number) {
  return await db
    .select({
      id: authorizedDevices.id,
      name: users.username,
      type: authorizedDevices.type,
      model: authorizedDevices.uuid,
      status: authorizedDevices.status,
      owner: users.username,
    })
    .from(authorizedDevices)
    .leftJoin(users, eq(authorizedDevices.userId, users.id))
    .where(eq(authorizedDevices.userId, userId));
}

export async function getDeviceDetailExtras(
  deviceUuid: string,
  userId: number | null
) {
  const [assignedCourseRows, deviceActivities, fallbackSessionsRaw] =
    await Promise.all([
      userId
        ? db
            .select({ name: courses.name, code: courses.code })
            .from(courseAssignments)
            .innerJoin(courses, eq(courseAssignments.courseCode, courses.code))
            .where(eq(courseAssignments.assigneeId, userId))
        : Promise.resolve([]),
      db
        .select()
        .from(activities)
        .where(eq(activities.affectedItem, deviceUuid))
        .orderBy(desc(activities.timestamp))
        .limit(5),
      userId
        ? db
            .select({
              event: lectureSessions.startedAt,
              courseCode: lectureSessions.courseCode,
              sessionId: lectureSessions.id,
            })
            .from(lectureSessions)
            .innerJoin(
              courseAssignments,
              eq(courseAssignments.courseCode, lectureSessions.courseCode)
            )
            .where(eq(courseAssignments.assigneeId, userId))
            .orderBy(desc(lectureSessions.startedAt))
            .limit(5)
        : Promise.resolve([]),
    ]);

  const assignedCourses = assignedCourseRows.map((c) => `${c.code} - ${c.name}`);
  const fallbackSessions =
    deviceActivities.length === 0 ? fallbackSessionsRaw : [];

  return { assignedCourses, deviceActivities, fallbackSessions };
}
