import { Router } from "express";
import { isModuleEnabled } from "../../core/features";
import { requireAdmin, requireStaffOrAdmin } from "../../core/middleware/auth";
import { adminDashboardRouter } from "../../modules/dashboard";
import { adminCoursesRouter } from "../../modules/courses";
import {
  adminAttendanceRouter,
  adminLectureSessionsRouter,
} from "../../modules/attendance";
import {
  adminDevicesRouter,
  deviceTelemetryRouter,
} from "../../modules/devices";
import { adminStudentsRouter } from "../../modules/students";
import { adminScheduleRouter } from "../../modules/schedule";
import { adminActivitiesRouter } from "../../modules/activities";
import { adminReportsRouter } from "../../modules/reports";
import { adminProfileRouter } from "../../modules/profile";
import { adminAuditLogsRouter } from "../../modules/audit-logs";

export const adminV1Router = Router();

// Hardware/IoT telemetry callbacks mounted before staff session auth
if (isModuleEnabled("devices")) {
  adminV1Router.use("/devices", deviceTelemetryRouter);
}

// All remaining /api/v1/admin/* routes inherit staff/admin auth once here
adminV1Router.use(requireStaffOrAdmin);

// Core admin routes (always enabled)
adminV1Router.use("/dashboard", adminDashboardRouter);
adminV1Router.use("/students", adminStudentsRouter);
adminV1Router.use("/profile", adminProfileRouter);

// Toggleable admin domain modules
if (isModuleEnabled("courses")) {
  adminV1Router.use("/courses", adminCoursesRouter);
}
if (isModuleEnabled("attendance")) {
  adminV1Router.use("/attendance", adminAttendanceRouter);
  adminV1Router.use("/lectureSessions", adminLectureSessionsRouter);
}
if (isModuleEnabled("devices")) {
  adminV1Router.use("/devices", adminDevicesRouter);
}
if (isModuleEnabled("schedule")) {
  adminV1Router.use("/schedule", adminScheduleRouter);
}
if (isModuleEnabled("activities")) {
  adminV1Router.use("/activities", adminActivitiesRouter);
}
if (isModuleEnabled("reports")) {
  adminV1Router.use("/reports", adminReportsRouter);
}
if (isModuleEnabled("auditLogs")) {
  adminV1Router.use("/audit-logs", requireAdmin, adminAuditLogsRouter);
}
