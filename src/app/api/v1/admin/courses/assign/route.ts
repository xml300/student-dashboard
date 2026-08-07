import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/data/db';
import { activities, courseAssignments, courses } from '@/data/db/schema';
import { and, eq } from 'drizzle-orm';
import { getCurrentUser } from '@/lib/auth';
import { Courses } from '@/data/models/courses';
import { Activities } from '@/data/models/activities';
import { Lecturers } from '@/data/models/lecturers';


export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const lecturerId = user.lecturerId;
  try {
    const { courseId } = await req.json();
    if (!courseId || !lecturerId) {
      return NextResponse.json({ error: 'Missing courseId or lecturerId' }, { status: 400 });
    }
    const isAssigned = await Lecturers.isAssignedCourse(lecturerId, courseId);
    if (isAssigned) {
      return NextResponse.json({ error: 'Course already assigned to this lecturer' }, { status: 409 });
    }

    await Lecturers.assignCourse(lecturerId, courseId);
    await Activities.create({
      category: 'Course Management',
      action: 'Assigned Course',
      affectedItem: `Course ID: ${courseId}`,
      details: `Assigned course ${courseId} to lecturer ${lecturerId}`,
    });

    return NextResponse.json({ success: true, courseId, lecturerId });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: 'Failed to assign course' }, { status: 500 });
  }
}
