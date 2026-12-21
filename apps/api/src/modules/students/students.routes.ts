import { Router } from "express";
import { Students, getAllStudentsSummary } from "@attendiq/db";
import { sendSuccess } from "../../core/response";
import { requireAuth } from "../../core/middleware/auth";

export const studentsRouter = Router();
export const adminStudentsRouter = Router();

studentsRouter.get("/", requireAuth, async (_req, res) => {
  const all = await Students.get();
  return sendSuccess(res, all);
});

adminStudentsRouter.get("/", async (_req, res) => {
  const allStudents = await getAllStudentsSummary();
  return sendSuccess(res, allStudents);
});
