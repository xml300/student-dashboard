import { NextResponse } from "next/server";
import { db } from "@/data/db";
import { courseAssignments, courses, lectureSessions, activities, lecturers } from "@/data/db/schema";
import { eq, inArray, desc } from "drizzle-orm";
import { AuthorizedDevices } from "@/data/models/authorized-devices";

interface NewActivity {
  event: string;
  timestamp: Date | null;
  status: string; 
}

export async function GET(req: Request, context: { params: Promise<{ deviceId: string }> }) {
  const { deviceId } = await context.params;
  if (!deviceId) {
    return NextResponse.json({ error: "Device ID required" }, { status: 400 });
  }
  try {
    const device = await AuthorizedDevices.getById(Number(deviceId))
    if (!device) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 });
    };
    
    let assignedCourses: string[] = [];
    if (device.userId) {
      const assignments = await db.select({ courseCode: courseAssignments.courseCode })
        .from(courseAssignments)
        .where(eq(courseAssignments.lecturerId, device.userId));
      if (assignments.length > 0) {
        const courseIds = assignments.map(a => a.courseCode).filter((id): id is string => typeof id === 'string');
        
        const courseRows = courseIds.length > 0
          ? await db.select({ name: courses.name, code: courses.code })
            .from(courses)
            .where(inArray(courses.code, courseIds))
          : [];
        assignedCourses = courseRows.map(c => `${c.code} - ${c.name}`);
      }
    }
    

    
    let recentActivity: NewActivity[] = [];
    const deviceActivities = await db.select()
      .from(activities)
      .where(eq(activities.affectedItem, device.uuid))
      .orderBy(desc(activities.timestamp))
      .limit(5);
    if (deviceActivities.length) {
      recentActivity = deviceActivities.map(a => ({
        event: a.action,
        timestamp: a.timestamp,
        status: "success",
        details: a.details,
        category: a.category
      }));
    } else if (device.userId) {
      
      const sessions = await db.select({
        event: lectureSessions.startedAt,
        courseCode: lectureSessions.courseCode,
        sessionId: lectureSessions.id
      })
        .from(lectureSessions)
        .leftJoin(courseAssignments, eq(courseAssignments.courseCode, lectureSessions.courseCode))
        .leftJoin(lecturers, eq(lecturers.id, courseAssignments.lecturerId))
        .where(eq(lecturers.userId, device.userId))
        .orderBy(desc(lectureSessions.startedAt))
        .limit(5);
      recentActivity = sessions.map(s => ({
        event: `Session ${s.sessionId} for course ${s.courseCode}`,
        timestamp: s.event,
        status: "success"
      }));
    }
    

    
    const response = {
      id: device.id,
      name: device.uuid,
      type: device.type || "Tablet",
      model: device.uuid,
      status: device.status || "active",
      lastSync: recentActivity.length ? recentActivity[0].timestamp : "",
      lastUsed: recentActivity.length ? recentActivity[0].timestamp : "",
      assignedCourses,
      recentActivity,
    };
    
    return NextResponse.json(response);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
