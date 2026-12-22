import { Router } from "express";
import bcrypt from "bcrypt";
import { Lecturers, Students, Users } from "@attendiq/db";
import {
  BadRequestError,
  UnauthorizedError,
  UserRole,
  oneOf,
  requireString,
  type SessionUser,
} from "@attendiq/shared";
import { config } from "@/config";
import { getEnabledModules } from "@/lib/featureFlags";
import { sendSuccess } from "@/lib/response";
import {
  clearAuthCookies,
  requireAuth,
  setAuthCookies,
  verifyRefreshToken,
} from "@/middleware/auth";

export const authRouter = Router();

async function hydrateSessionUser(userId: number): Promise<SessionUser | null> {
  const user = await Users.getById(userId);
  if (!user) return null;

  const sessionUser: SessionUser = {
    id: user.id,
    name: user.username,
    email: user.username,
    roleId: user.roleId,
    createdAt: user.createdAt,
  };

  if (user.roleId === UserRole.STUDENT) {
    const student = await Students.getByUserId(user.id);
    if (student) {
      sessionUser.studentId = student.students.id;
      sessionUser.matricNo = student.students.matricNo;
    }
  } else if (user.roleId === UserRole.LECTURER) {
    const lecturer = await Lecturers.getByUsername(user.username);
    if (lecturer) {
      sessionUser.lecturerId = lecturer.id;
    }
  }

  return sessionUser;
}

authRouter.post("/login", async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const username = requireString(body, "username", "Username is required");
  const password = requireString(body, "password", "Password is required");

  const user = await Users.getByUsername(username);
  if (!user) {
    throw new UnauthorizedError("Invalid credentials");
  }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) {
    throw new UnauthorizedError("Invalid credentials");
  }

  const sessionUser = await hydrateSessionUser(user.id);
  if (!sessionUser) {
    throw new UnauthorizedError("Unable to load user profile");
  }

  setAuthCookies(res, sessionUser);
  const enabledModules = await getEnabledModules();
  return sendSuccess(res, { user: sessionUser, enabledModules });
});

authRouter.post("/signup", async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const username = requireString(body, "username", "Username is required");
  const password = requireString(body, "password", "Password is required");
  const accountType = oneOf(
    body.accountType,
    ["student", "staff"] as const,
    "accountType must be 'student' or 'staff'"
  );

  let sessionUser: SessionUser;

  if (accountType === "student") {
    const { newUser, newStudent } = await Students.create({
      matricNo: username,
      password,
    });
    sessionUser = {
      id: newUser.id,
      name: newUser.username,
      email: newUser.username,
      roleId: newUser.roleId,
      studentId: newStudent.id,
      matricNo: newStudent.matricNo,
      createdAt: newUser.createdAt,
    };
  } else if (accountType === "staff") {
    const newLecturer = await Lecturers.create({
      username,
      password,
    });
    sessionUser = {
      id: newLecturer.id,
      name: newLecturer.username,
      email: newLecturer.username,
      roleId: newLecturer.roleId,
      lecturerId: newLecturer.id,
      createdAt: newLecturer.createdAt,
    };
  } else {
    throw new BadRequestError("Invalid account type");
  }

  setAuthCookies(res, sessionUser);
  const enabledModules = await getEnabledModules();
  return sendSuccess(res, { user: sessionUser, enabledModules }, { status: 201 });
});

authRouter.post("/refresh", async (req, res) => {
  const refreshToken = req.cookies?.[config.refreshCookieName];
  if (typeof refreshToken !== "string" || !refreshToken) {
    throw new UnauthorizedError("Missing refresh token");
  }

  const decoded = verifyRefreshToken(refreshToken);
  if (!decoded) {
    clearAuthCookies(res);
    throw new UnauthorizedError("Invalid or expired refresh token");
  }

  const sessionUser = await hydrateSessionUser(decoded.id);
  if (!sessionUser) {
    clearAuthCookies(res);
    throw new UnauthorizedError("User not found");
  }

  setAuthCookies(res, sessionUser);
  const enabledModules = await getEnabledModules();
  return sendSuccess(res, { user: sessionUser, enabledModules });
});

authRouter.post("/logout", (_req, res) => {
  clearAuthCookies(res);
  return sendSuccess(res, { loggedOut: true });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const freshUser = await hydrateSessionUser(req.user!.id);
  if (!freshUser) {
    clearAuthCookies(res);
    throw new UnauthorizedError("User not found");
  }
  const enabledModules = await getEnabledModules();
  return sendSuccess(res, { user: freshUser, enabledModules });
});
