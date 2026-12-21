import { Router } from "express";
import { isModuleEnabled } from "../../core/features";
import { requireStudent } from "../../core/middleware/auth";
import { meCoursesRouter } from "../../modules/courses";

export const meV1Router = Router();

// All /api/v1/me/* routes inherit student auth once here
meV1Router.use(requireStudent);

if (isModuleEnabled("courses")) {
  meV1Router.use("/courses", meCoursesRouter);
}
