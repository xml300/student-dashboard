import { Courses } from "@/data/models/courses";
import { getCurrentUser } from "@/lib/auth";
import { Activities } from "@/data/models/activities";
import { Lecturers } from "@/data/models/lecturers";
import {
  createApiHandler,
  apiSuccess,
  UnauthorizedError,
  BadRequestError,
  ConflictError,
} from "@/lib/api/handler";

export const GET = createApiHandler(async () => {
  const user = await getCurrentUser();
  if (!user || !user.lecturerId) {
    throw new UnauthorizedError("No Lecturer Assigned");
  }

  const coursesList = await Courses.getByLecturerId(user.lecturerId);
  return apiSuccess(coursesList);
});

export const POST = createApiHandler(async (req) => {
  const user = await getCurrentUser();
  if (!user || !user.lecturerId) {
    throw new UnauthorizedError("No Lecturer Assigned");
  }

  const { name, code, desc, unit, semester, status } = await req.json();
  if (!name || !code || !desc) {
    throw new BadRequestError("Missing required fields");
  }

  const existing = await Courses.getByCode(code);
  if (existing) {
    throw new ConflictError("Course already exists");
  }

  const course = await Courses.create({
    name,
    code,
    desc,
    unit,
    status,
    semester,
  });

  await Activities.create({
    userId: user.id,
    category: "Course Management",
    action: "Created new course",
    affectedItem: code,
    details: `Course '${name}' created by lecturer ${user.lecturerId}`,
  });

  await Lecturers.assignCourse(user.lecturerId, course.code);

  return apiSuccess(
    {
      course: {
        name,
        code,
        description: desc,
        credits: unit,
        status,
        semester,
      },
    },
    { status: 201 }
  );
});
