import { desc, eq, inArray } from "drizzle-orm";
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
  let assignedCourses: string[] = [];
  if (userId) {
    const assignments = await db
      .select({ courseCode: courseAssignments.courseCode })
      .from(courseAssignments)
      .where(eq(courseAssignments.assigneeId, userId));
    const courseIds = assignments
      .map((a) => a.courseCode)
      .filter((id): id is string => typeof id === "string");

    if (courseIds.length > 0) {
      const courseRows = await db
        .select({ name: courses.name, code: courses.code })
        .from(courses)
        .where(inArray(courses.code, courseIds));
      assignedCourses = courseRows.map((c) => `${c.code} - ${c.name}`);
    }
  }

  const deviceActivities = await db
    .select()
    .from(activities)
    .where(eq(activities.affectedItem, deviceUuid))
    .orderBy(desc(activities.timestamp))
    .limit(5);

  const fallbackSessions =
    deviceActivities.length === 0 && userId
      ? await db
          .select({
            event: lectureSessions.startedAt,
            courseCode: lectureSessions.courseCode,
            sessionId: lectureSessions.id,
          })
          .from(lectureSessions)
          .leftJoin(
            courseAssignments,
            eq(courseAssignments.courseCode, lectureSessions.courseCode)
          )
          .where(eq(courseAssignments.assigneeId, userId))
          .orderBy(desc(lectureSessions.startedAt))
          .limit(5)
      : [];

  return { assignedCourses, deviceActivities, fallbackSessions };
}
