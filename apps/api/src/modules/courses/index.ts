import type { ApiModuleManifest } from "../../lib/moduleTypes";
import {
  coursesRouter,
  meCoursesRouter,
  adminCoursesRouter,
} from "./courses.routes";

export const coursesModule: ApiModuleManifest = {
  id: "courses",
  v1: [{ path: "/courses", router: coursesRouter }],
  me: [{ path: "/courses", router: meCoursesRouter }],
  admin: [{ path: "/courses", router: adminCoursesRouter }],
};

export { coursesRouter, meCoursesRouter, adminCoursesRouter };
