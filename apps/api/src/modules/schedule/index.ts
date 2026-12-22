import type { ApiModuleManifest } from "../../lib/moduleTypes";
import { scheduleRouter, adminScheduleRouter } from "./schedule.routes";

export const scheduleModule: ApiModuleManifest = {
  id: "schedule",
  v1: [{ path: "/schedule", router: scheduleRouter }],
  admin: [{ path: "/schedule", router: adminScheduleRouter }],
};

export { scheduleRouter, adminScheduleRouter };
