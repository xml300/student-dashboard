import type { ApiModuleManifest } from "../../lib/moduleTypes";
import { adminAuditLogsRouter } from "./auditLogs.routes";

export const auditLogsModule: ApiModuleManifest = {
  id: "auditLogs",
  admin: [{ path: "/audit-logs", router: adminAuditLogsRouter, adminOnly: true }],
};

export { adminAuditLogsRouter };
