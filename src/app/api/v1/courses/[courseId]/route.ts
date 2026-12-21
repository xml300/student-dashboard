import { apiRoute, apiSuccess, NotFoundError } from "@/lib/api/handler";
import { getCourseApiOverview } from "@/data/queries/course";

export const GET = apiRoute<{ courseId: string }>().handle(
  async (_req, { params }) => {
    const overview = await getCourseApiOverview(params.courseId);

    if (!overview) {
      throw new NotFoundError("Course not found");
    }

    const course = {
      ...overview.course,
      title: overview.course.courseName,
      attendanceRate:
        Number(overview.attendanceRate).toFixed(2) + "%" || "N/A",
      lastAttendance: overview.lastAttendance || "N/A",
      nextSession: overview.nextSession || "N/A",
      recentSessions: overview.recentSessions,
    };

    return apiSuccess(course);
  }
);
