import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { getAuthorizedDevicesWithOwner } from "@/data/queries/device";
import { EmptyState } from "@/components/CivicPrimitives";
import DevicesManagementClient, { ManagedDeviceItem } from "./DevicesManagementClient";

export default async function DevicesManagementPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Authentication Required"
        description="Please sign in to inspect authorized attendance devices."
        action={
          <Link href="/login" className="btn-primary min-h-[44px]">
            Sign in
          </Link>
        }
      />
    );
  }

  const isAdmin = user.roleId === UserRole.ADMIN;

  const rows = await getAuthorizedDevicesWithOwner(
    isAdmin ? undefined : user.id
  );

  const devices: ManagedDeviceItem[] = rows.map((row) => ({
    id: row.id,
    name: `${row.type || "Device"} #${row.id}`,
    uuid: row.uuid,
    type: row.type ?? "Unknown",
    status: row.status ?? "offline",
    owner: row.ownerName ?? "Unassigned",
    ownerRole:
      row.ownerRoleName ??
      (row.ownerRoleId === UserRole.ADMIN
        ? "Admin"
        : row.ownerRoleId === UserRole.LECTURER
          ? "Lecturer"
          : "Student"),
    authorizedAt: row.authorizedAt ? row.authorizedAt.toISOString() : null,
    lastSync: row.updatedAt ? row.updatedAt.toISOString() : null,
  }));

  return <DevicesManagementClient initialDevices={devices} isAdmin={isAdmin} />;
}
