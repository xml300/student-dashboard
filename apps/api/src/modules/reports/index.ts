import type { ApiModuleManifest } from "../../lib/moduleTypes";
import { adminReportsRouter } from "./reports.routes";

export const reportsModule: ApiModuleManifest = {
  id: "reports",
  admin: [{ path: "/reports", router: adminReportsRouter }],
};

export { adminReportsRouter };
