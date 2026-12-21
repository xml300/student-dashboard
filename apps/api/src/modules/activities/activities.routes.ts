import { Router } from "express";
import {
  Activities,
  getAllActivitiesOrdered,
  getScopedLecturerActivitiesByLecturerId,
} from "@attendiq/db";
import { UserRole } from "@attendiq/shared";
import { sendSuccess } from "../../core/response";
import { requireAuth } from "../../core/middleware/auth";

export const activitiesRouter = Router();
export const adminActivitiesRouter = Router();

activitiesRouter.get("/", requireAuth, async (req, res) => {
  const activities = await Activities.getByUserId(req.user!.id);
  return sendSuccess(res, activities);
});

adminActivitiesRouter.get("/", requireAuth, async (req, res) => {
  const user = req.user!;
  if (user.roleId === UserRole.ADMIN) {
    const activities = await getAllActivitiesOrdered();
    return sendSuccess(res, activities);
  }

  if (user.roleId === UserRole.LECTURER) {
    const activities = await getScopedLecturerActivitiesByLecturerId(
      user.id,
      user.lecturerId ?? user.id
    );
    return sendSuccess(res, activities);
  }

  const activities = await Activities.getByUserId(user.id);
  return sendSuccess(res, activities);
});
