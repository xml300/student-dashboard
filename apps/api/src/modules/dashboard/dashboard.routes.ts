import { Router } from "express";
import {
  Lecturers,
  Students,
} from "@attendiq/db";
import { NotFoundError, UserRole } from "@attendiq/shared";
import { sendSuccess } from "../../core/response";
import { requireStudent } from "../../core/middleware/auth";

export const dashboardRouter = Router();
export const adminDashboardRouter = Router();

// GET /api/v1/dashboard (core student identity summary)
dashboardRouter.get("/", requireStudent, async (req, res) => {
  const user = req.user!;
  const student = await Students.getByUserId(user.id);
  if (!student) {
    throw new NotFoundError("Student not found");
  }

  return sendSuccess(res, {
    regNo: user.matricNo ?? null,
    username: user.name,
  });
});

// GET /api/v1/dashboard/overview (core student dashboard shell payload)
dashboardRouter.get("/overview", requireStudent, async (req, res) => {
  const user = req.user!;
  return sendSuccess(res, {
    studentId: user.studentId ?? null,
    username: user.name,
    matricNo: user.matricNo ?? null,
  });
});

// GET /api/v1/admin/dashboard (core admin summary)
adminDashboardRouter.get("/", async (_req, res) => {
  const [students, lecturers] = await Promise.all([
    Students.get(),
    Lecturers.get(),
  ]);

  return sendSuccess(res, {
    numStudents: students.length,
    numLecturers: lecturers.length,
  });
});

// GET /api/v1/admin/dashboard/overview (core campus/staff totals only)
adminDashboardRouter.get("/overview", async (req, res) => {
  const user = req.user!;
  const isAdmin = user.roleId === UserRole.ADMIN;

  if (isAdmin) {
    const [students, lecturers] = await Promise.all([
      Students.get(),
      Lecturers.get(),
    ]);
    return sendSuccess(res, {
      scope: "admin",
      totals: {
        students: students.length,
        lecturers: lecturers.length,
      },
    });
  }

  return sendSuccess(res, {
    scope: "staff",
    totals: {
      lecturers: 1,
    },
  });
});
