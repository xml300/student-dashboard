import { Router } from "express";
import {
  Activities,
  Users,
} from "@attendiq/db";
import { NotFoundError } from "@attendiq/shared";
import { recordAuditLog } from "@/lib/audit";
import { sendSuccess } from "@/lib/response";
import {
  requireStaffOrAdmin,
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
adminProfileRouter.get("/", requireStaffOrAdmin, async (req, res) => {
  const userSession = req.user!;
  const user = await Users.getById(userSession.id);
  if (!user) {
    throw new NotFoundError("User not found");
  }

  return sendSuccess(res, {
    id: userSession.lecturerId ?? userSession.id,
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
  requireStaffOrAdmin,
  validate(updateAdminProfileSchema),
  async (req, res) => {
    const userSession = req.user!;
    const {
      body: { name },
    } = getValidated(req, updateAdminProfileSchema);

  const user = await Users.getById(userSession.id);
  if (!user) {
    throw new NotFoundError("User not found");
  }

  await Users.update(userSession.id, { username: name });

  const targetId = userSession.lecturerId ?? userSession.id;

  await Promise.all([
    Activities.create({
      userId: userSession.id,
      category: "User Management",
      action: "Profile updated",
      affectedItem: targetId.toString(),
      details: `Staff account ${user.username} profile updated.`,
    }),
    recordAuditLog(req, userSession, {
      action: "profile.updated",
      entityType: "user",
      entityId: userSession.id,
      metadata: {
        previousUsername: user.username,
        newUsername: name,
      },
    }),
  ]);

  return sendSuccess(res, { message: "Profile updated successfully" });
});
