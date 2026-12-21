import { Router } from "express";
import { isModuleEnabled } from "../../core/features";
import { authRouter } from "../../modules/auth";
import { dashboardRouter } from "../../modules/dashboard";
import { coursesRouter } from "../../modules/courses";
import { attendanceRouter } from "../../modules/attendance";
import { deviceRouter } from "../../modules/devices";
import { studentsRouter } from "../../modules/students";
import { scheduleRouter } from "../../modules/schedule";
import { activitiesRouter } from "../../modules/activities";
import { profileRouter } from "../../modules/profile";
import { adminV1Router } from "./admin.routes";
import { meV1Router } from "./me.routes";

export const v1Router = Router();

// Core routes (always enabled)
v1Router.use("/auth", authRouter);
v1Router.use("/dashboard", dashboardRouter);
v1Router.use("/students", studentsRouter);
v1Router.use("/profile", profileRouter);

// Grouped portal base paths
v1Router.use("/me", meV1Router);
v1Router.use("/admin", adminV1Router);

// Toggleable domain base paths
if (isModuleEnabled("courses")) {
  v1Router.use("/courses", coursesRouter);
}
if (isModuleEnabled("attendance")) {
  v1Router.use("/attendance", attendanceRouter);
}
if (isModuleEnabled("devices")) {
  v1Router.use("/device", deviceRouter);
}
if (isModuleEnabled("schedule")) {
  v1Router.use("/schedule", scheduleRouter);
}
if (isModuleEnabled("activities")) {
  v1Router.use("/activities", activitiesRouter);
}
