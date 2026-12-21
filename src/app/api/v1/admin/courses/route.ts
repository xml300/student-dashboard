import { Courses } from "@/data/models/courses";
import { Activities } from "@/data/models/activities";
import { Lecturers } from "@/data/models/lecturers";
import { recordAuditLog } from "@/lib/audit";
import {
  lecturerRoute,
  validateBody,
  requireString,
  requireNumber,
  optionalString,
  apiSuccess,
  BadRequestError,
  ConflictError,
} from "@/lib/api/handler";

export const GET = lecturerRoute().handle(async (_req, { user }) => {
  const coursesList = await Courses.getByLecturerId(user.lecturerId);
  return apiSuccess(coursesList);
});

export const POST = lecturerRoute()
  .use(
    validateBody((raw) => {
      if (!raw.name || !raw.code || !raw.desc) {
        throw new BadRequestError("Missing required fields");
      }
      return {
        name: requireString(raw, "name", "Missing required fields"),
        code: requireString(raw, "code", "Missing required fields"),
        desc: requireString(raw, "desc", "Missing required fields"),
        unit: requireNumber(raw, "unit", "Invalid or missing unit"),
        semester: requireNumber(raw, "semester", "Invalid or missing semester"),
        status: optionalString(raw, "status") ?? "active",
      };
    })
  )
  .handle(async (req, { user, body }) => {
    const { name, code, desc, unit, semester, status } = body;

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

    await Promise.all([
      Activities.create({
        userId: user.id,
        courseCode: code,
        category: "Course Management",
        action: "Created new course",
        affectedItem: code,
        details: `Course '${name}' created by lecturer ${user.lecturerId}`,
      }),
      recordAuditLog(req, user, {
        action: "course.created",
        entityType: "course",
        entityId: code,
        metadata: { name, unit, semester, status },
      }),
    ]);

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
