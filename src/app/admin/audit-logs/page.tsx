import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { getAllAuditLogsWithActors } from "@/data/queries/audit";
import { EmptyState } from "@/components/CivicPrimitives";
import AuditLogsClient, { SerializedAuditLog } from "./AuditLogsClient";

export default async function AdminAuditLogsPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Authentication Required"
        description="Please sign in as an administrator to inspect audit logs."
        action={
          <Link href="/login" className="btn-primary min-h-[44px]">
            Sign in
          </Link>
        }
      />
    );
  }

  if (user.roleId !== UserRole.ADMIN) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Administrator Access Required"
        description="Immutable system audit logs are restricted to campus administrators."
        action={
          <Link href="/admin" className="btn-primary min-h-[44px]">
            Back to Overview
          </Link>
        }
      />
    );
  }

  const rows = await getAllAuditLogsWithActors(250);
  const formattedLogs: SerializedAuditLog[] = rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));

  return <AuditLogsClient initialLogs={formattedLogs} />;
}
