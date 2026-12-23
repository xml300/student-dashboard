import { Router } from "express";
import {
  Activities,
  Lecturers,
  Users,
} from "@attendiq/db";
import { NotFoundError } from "@attendiq/shared";
import { recordAuditLog } from "@/lib/audit";
import { sendSuccess } from "@/lib/response";
import {
  requireLecturer,
  requireStudent,
} from "@/middleware/auth";
import { getValidated, validate } from "@/middleware/validate";
import { updateAdminProfileSchema } from "./profile.schemas";

export const profileRouter = Router();
export const adminProfileRouter = Router();

// GET /api/v1/profile (core student profile only)
profileRouter.get("/", requireStudent, async (req, res) => {
  const user = req.user!;
  const userRow = await Users.getById(user.id);

  return sendSuccess(res, {
    id: user.id,
    username: userRow?.username ?? user.name,
    matricNo: user.matricNo ?? null,
    createdAt: userRow?.createdAt ?? user.createdAt,
  });
});

// GET /api/v1/admin/profile (core lecturer/admin profile only)
adminProfileRouter.get("/", requireLecturer, async (req, res) => {
  const userSession = req.user!;
  const lecturerId = userSession.lecturerId!;
  const user = await Users.getById(userSession.id);

  return sendSuccess(res, {
    id: lecturerId,
    name: user.username,
    department: "",
    email: "",
    phone: "",
    joinDate: user.createdAt,
    profileImage: "/default-profile.png",
  });
});

// PATCH /api/v1/admin/profile
adminProfileRouter.patch(
  "/",
  requireLecturer,
  validate(updateAdminProfileSchema),
  async (req, res) => {
    const userSession = req.user!;
    const lecturerId = userSession.lecturerId!;
    const {
      body: { name },
    } = getValidated(req, updateAdminProfileSchema);

  const lecturer = await Lecturers.getById(lecturerId);
  if (!lecturer) {
    throw new NotFoundError("Lecturer not found");
  }

  await Users.update(userSession.id, { username: name });

  await Promise.all([
    Activities.create({
      userId: userSession.id,
      category: "User Management",
      action: "Profile updated",
      affectedItem: lecturerId.toString(),
      details: `Lecturer ${lecturerId} profile updated.`,
    }),
    recordAuditLog(req, userSession, {
      action: "profile.updated",
      entityType: "user",
      entityId: userSession.id,
      metadata: {
        previousUsername: lecturer.username,
        newUsername: name,
      },
    }),
  ]);

  return sendSuccess(res, { message: "Profile updated successfully" });
});
