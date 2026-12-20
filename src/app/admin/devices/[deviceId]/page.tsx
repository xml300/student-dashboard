import Link from "next/link";
import { ArrowLeft, ShieldAlert, Smartphone } from "lucide-react";
import { eq } from "drizzle-orm";
import { db } from "@/data/db";
import { authorizedDevices, users, roles } from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { EmptyState } from "@/components/CivicPrimitives";
import DeviceDetailClient from "./DeviceDetailClient";

export const dynamic = "force-dynamic";

export default async function DeviceDetailsPage({
  params,
}: {
  params: Promise<{ deviceId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Authentication Required"
        description="Please sign in to inspect device telemetry."
        action={
          <Link href="/login" className="btn-primary min-h-[44px]">
            Sign in
          </Link>
        }
      />
    );
  }

  const parsedId = Number((await params).deviceId);
  if (!Number.isFinite(parsedId)) {
    return (
      <EmptyState
        icon={<Smartphone />}
        title="Invalid Device ID"
        description="The requested device identifier is not valid."
        action={
          <Link href="/admin/devices" className="btn-secondary min-h-[44px]">
            <ArrowLeft className="h-4 w-4" />
            Back to Devices
          </Link>
        }
      />
    );
  }

  const [row] = await db
    .select({
      id: authorizedDevices.id,
      userId: authorizedDevices.userId,
      uuid: authorizedDevices.uuid,
      type: authorizedDevices.type,
      status: authorizedDevices.status,
      authorizedAt: authorizedDevices.authorizedAt,
      updatedAt: authorizedDevices.updatedAt,
      ownerName: users.username,
      ownerRoleId: users.roleId,
      ownerRoleName: roles.name,
    })
    .from(authorizedDevices)
    .leftJoin(users, eq(authorizedDevices.userId, users.id))
    .leftJoin(roles, eq(users.roleId, roles.id))
    .where(eq(authorizedDevices.id, parsedId))
    .limit(1);

  if (!row) {
    return (
      <EmptyState
        icon={<Smartphone />}
        title="Device Not Found"
        description="No authorized device matched that ID."
        action={
          <Link href="/admin/devices" className="btn-secondary min-h-[44px]">
            <ArrowLeft className="h-4 w-4" />
            Back to Devices
          </Link>
        }
      />
    );
  }

  const isAdmin = user.roleId === UserRole.ADMIN;
  if (!isAdmin && row.userId !== user.id) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Access Restricted"
        description="You can only manage devices registered to your own account."
        action={
          <Link href="/admin/devices" className="btn-secondary min-h-[44px]">
            <ArrowLeft className="h-4 w-4" />
            Back to My Devices
          </Link>
        }
      />
    );
  }

  return (
    <DeviceDetailClient
      initialDevice={{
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
      }}
    />
  );
}
