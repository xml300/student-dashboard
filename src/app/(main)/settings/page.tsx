import { getCurrentUser } from "@/lib/auth";
import SettingsClient from "./SettingsClient";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  return (
    <SettingsClient
      username={user?.name ?? "Student"}
      matricNo={user?.matricNo ?? "Not assigned"}
    />
  );
}
