import { NextResponse } from "next/server";
import { db } from "@/data/db";
import { lectureSessions, courses } from "@/data/db/schema";
import { eq } from "drizzle-orm";
import { LectureSessions } from "@/data/models/lecture-sessions";


export async function GET() {
  const schedule = await db
    .select({
      id: lectureSessions.id,
      title: courses.name,
      date: lectureSessions.createdAt,
      startTime: lectureSessions.startedAt,
      endTime: lectureSessions.endedAt,
      location: courses.name,
      type: courses.code,
      courseCode: courses.code,
    })
    .from(lectureSessions)
    .leftJoin(courses, eq(lectureSessions.courseCode, courses.code));


  const formatted = schedule.map((event) => ({
    ...event,
    date: event.date?.toISOString().split('T')[0],
    startTime: event.startTime?.toISOString().split('T')[1]?.slice(0, 5),
    endTime: event.endTime?.toISOString().split('T')[1]?.slice(0, 5),
    location: event.location || '',
  }));
  return NextResponse.json({ success: true, data: formatted });
}


export async function POST(req: Request) {
  const body = await req.json();
  const { courseId, sessionDatetime, duration } = body;
  if (!courseId || !sessionDatetime || !duration) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }
  const newSession = await LectureSessions.create({
    courseCode: courseId,
    startedAt: new Date(sessionDatetime),
    duration
  });
  return NextResponse.json({ success: true, data: newSession });
}

export async function PUT(req: Request) {
  const body = await req.json();
  const { sessionId, sessionDatetime, duration } = body;
  if (!sessionId) {
    return NextResponse.json({ success: false, error: { code: 400, message: 'Missing sessionId' }}, { status: 400 });
  }
  const updatedSession = await LectureSessions.update(sessionId, {
    startedAt: new Date(sessionDatetime),
    duration: duration
  }); 
  return NextResponse.json({success: true, data: updatedSession});
}


export async function DELETE(req: Request) {
  const body = await req.json();
  const { sessionId } = body;
  if (!sessionId) {
    return NextResponse.json({ success: false, error: { code: 400, message: 'Missing sessionId' }}, { status: 400 });
  }
  await LectureSessions.delete(sessionId);
  return NextResponse.json({ success: true });
}
