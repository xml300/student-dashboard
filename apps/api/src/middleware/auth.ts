import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import {
  ForbiddenError,
  UnauthorizedError,
  UserRole,
  type SessionUser,
} from "@attendiq/shared";
import { config } from "@/config";
import { bindUserToLogger } from "@/middleware/requestContext";

export interface JwtUserPayload {
  id: number;
  name: string;
  email: string;
  roleId: number;
  studentId?: number;
  matricNo?: string;
  lecturerId?: number;
  createdAt: string;
}

export type LecturerUser = SessionUser & { lecturerId: number };
export type StudentUser = SessionUser & { studentId: number };

export function toJwtPayload(user: SessionUser): JwtUserPayload {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roleId: user.roleId,
    studentId: user.studentId,
    matricNo: user.matricNo,
    lecturerId: user.lecturerId,
    createdAt:
      user.createdAt instanceof Date
        ? user.createdAt.toISOString()
        : String(user.createdAt),
  };
}

export function fromJwtPayload(payload: JwtUserPayload): SessionUser {
  return {
    id: payload.id,
    name: payload.name,
    email: payload.email,
    roleId: payload.roleId,
    studentId: payload.studentId,
    matricNo: payload.matricNo,
    lecturerId: payload.lecturerId,
    createdAt: new Date(payload.createdAt),
  };
}

export function signAccessToken(user: SessionUser): string {
  return jwt.sign(toJwtPayload(user), config.jwtAccessSecret, {
    expiresIn: config.accessTokenTtlSeconds,
  });
}

export function signRefreshToken(user: SessionUser): string {
  return jwt.sign({ id: user.id, roleId: user.roleId }, config.jwtRefreshSecret, {
    expiresIn: config.refreshTokenTtlSeconds,
  });
}

export function verifyAccessToken(token: string): SessionUser | null {
  try {
    const decoded = jwt.verify(token, config.jwtAccessSecret) as JwtUserPayload;
    return fromJwtPayload(decoded);
  } catch {
    return null;
  }
}

export function verifyRefreshToken(
  token: string
): { id: number; roleId: number } | null {
  try {
    const decoded = jwt.verify(token, config.jwtRefreshSecret) as {
      id: number;
      roleId: number;
    };
    return decoded;
  } catch {
    return null;
  }
}

export function setAuthCookies(res: Response, user: SessionUser): void {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  res.cookie(config.accessCookieName, accessToken, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: "lax",
    path: "/",
    maxAge: config.accessTokenTtlSeconds * 1000,
  });

  res.cookie(config.refreshCookieName, refreshToken, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: config.refreshTokenTtlSeconds * 1000,
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(config.accessCookieName, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: "lax",
    path: "/",
  });
  res.clearCookie(config.refreshCookieName, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: "lax",
    path: "/api/v1/auth",
  });
}

function extractAccessToken(req: Request): string | undefined {
  const cookieToken = req.cookies?.[config.accessCookieName];
  if (typeof cookieToken === "string" && cookieToken.length > 0) {
    return cookieToken;
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return undefined;
}

export function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const token = extractAccessToken(req);
  if (token) {
    const user = verifyAccessToken(token);
    if (user) {
      bindUserToLogger(req, user);
    }
  }
  next();
}

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const token = extractAccessToken(req);
  if (!token) {
    throw new UnauthorizedError("Unauthorized");
  }
  const user = verifyAccessToken(token);
  if (!user) {
    throw new UnauthorizedError("Session expired or invalid");
  }
  bindUserToLogger(req, user);
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    requireAuth(req, res, () => {
      if (!req.user || !allowedRoles.includes(req.user.roleId as UserRole)) {
        throw new ForbiddenError("Insufficient permissions");
      }
      next();
    });
  };
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    if (!req.user || req.user.roleId !== UserRole.ADMIN) {
      throw new ForbiddenError("Admin access required");
    }
    next();
  });
}

export function requireLecturer(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    if (!req.user || !req.user.lecturerId) {
      throw new UnauthorizedError("No Lecturer Assigned");
    }
    next();
  });
}

export function requireStaffOrAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    if (
      !req.user ||
      (req.user.roleId !== UserRole.ADMIN &&
        req.user.roleId !== UserRole.LECTURER)
    ) {
      throw new ForbiddenError("Staff or admin access required");
    }
    next();
  });
}

export function requireStudent(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    if (!req.user || !req.user.studentId) {
      throw new ForbiddenError("Forbidden");
    }
    next();
  });
}
