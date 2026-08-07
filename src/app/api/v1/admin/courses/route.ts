import { NextResponse } from "next/server";
import { Courses } from "@/data/models/courses";
import { getCurrentUserRequired } from "@/lib/auth";
import { Activities } from "@/data/models/activities";
import { Lecturers } from "@/data/models/lecturers";


export async function GET() {
  const user = await getCurrentUserRequired();
  if(!user.lecturerId){
    return NextResponse.json({ message: "No Lecturer Assigned" }, { status: 401 });
  }

  const coursesList = await Courses.getByLecturerId(user.lecturerId);
  return NextResponse.json({
    success: true,
    data: coursesList
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUserRequired();
  if(!user.lecturerId){
    return NextResponse.json({ message: "No Lecturer Assigned" }, { status: 401 });
  }

  const { courseName, courseCode, courseDesc, courseUnit, semester, status } = await req.json();
  if (!courseName || !courseCode || !courseDesc) {
    return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 });
  }
  
  const existing = await Courses.getByCode(courseCode);
  if (existing) {
    return NextResponse.json({ success: false, error: "Course already exists" }, { status: 409 });
  }
  
  const course = await Courses.create({
    courseName,
    courseCode,
    courseDesc,
    courseUnit,
    status,
    semester
  });

  
  await Activities.create({
    category: "Course Management",
    action: "Created new course",
    affectedItem: courseCode,
    details: `Course '${courseName}' created by lecturer ${user.lecturerId}`
  });

  await Lecturers.assignCourse(user.lecturerId, course.id);

  return NextResponse.json({ success: true, data: {
    course: { name: courseName, id: courseCode, description: courseDesc, credits: courseUnit, status, semester }
  }});
}
