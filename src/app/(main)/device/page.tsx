import { desc, eq } from "drizzle-orm";
import { db } from "@/data/db";
import { authorizedDevices } from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { formatLedgerDateTime } from "../_lib/format";
import DeviceClient, { type StudentDeviceData } from "./DeviceClient";

export const dynamic = "force-dynamic";

export default async function DevicePage() {
  const user = await getCurrentUser();

  let initialDevice: StudentDeviceData | null = null;

  if (user?.id) {
    const [row] = await db
      .select()
      .from(authorizedDevices)
      .where(eq(authorizedDevices.userId, user.id))
      .orderBy(desc(authorizedDevices.updatedAt))
      .limit(1);

    if (row) {
      initialDevice = {
        id: row.id,
        uuid: row.uuid,
        type: row.type ?? "Authorized Device",
        status: row.status,
        authorizedAtLabel: formatLedgerDateTime(row.authorizedAt),
        updatedAtLabel: formatLedgerDateTime(row.updatedAt ?? row.authorizedAt),
      };
    }
  }

  return <DeviceClient initialDevice={initialDevice} />;
}
