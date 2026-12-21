import { getCurrentUser } from "@/lib/auth";
import { formatLedgerDateTime } from "../_lib/format";
import DeviceClient from "./DeviceClient";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import { redirect } from "next/navigation";


export default async function DevicePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/login");
  }

  const [device] = await AuthorizedDevices.getByUserId(user.id);

  const initialDevice = !device ? null : {
    id: device.id,
    uuid: device.uuid,
    type: device.type ?? "Authorized Device",
    status: device.status,
    authorizedAtLabel: formatLedgerDateTime(device.authorizedAt),
    updatedAtLabel: formatLedgerDateTime(device.updatedAt),
  };

  return <DeviceClient initialDevice={initialDevice} />;
}
