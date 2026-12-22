import type { ApiModuleManifest } from "../../lib/moduleTypes";
import { activitiesRouter, adminActivitiesRouter } from "./activities.routes";

export const activitiesModule: ApiModuleManifest = {
  id: "activities",
  v1: [{ path: "/activities", router: activitiesRouter }],
  admin: [{ path: "/activities", router: adminActivitiesRouter }],
};

export { activitiesRouter, adminActivitiesRouter };
