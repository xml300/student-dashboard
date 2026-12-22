import { lazy } from "react";
import { ShieldCheck } from "lucide-react";
import type { ModuleManifest } from "@/lib/moduleTypes";

const AdminAuditLogsPage = lazy(() => import("@/modules/audit-logs/pages/AdminAuditLogsPage"));

export const auditLogsManifest: ModuleManifest = {
  id: "auditLogs",
  routes: {
    admin: [
      { path: "audit-logs", component: AdminAuditLogsPage, adminOnly: true },
    ],
  },
  nav: {
    admin: [
      {
        scope: "admin",
        adminGroup: "Infrastructure",
        adminLabel: "Audit Logs",
        label: "Audit Logs",
        href: "/admin/audit-logs",
        icon: ShieldCheck,
        keywords: "audit trail security mutations immutable logs",
        order: 60,
      },
    ],
  },
};
