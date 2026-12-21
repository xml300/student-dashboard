import { useAuth } from "@/lib/auth";
import SettingsClient from "./SettingsClient";

export default function StudentSettingsPage() {
  const { user } = useAuth();
  return (
    <SettingsClient
      username={user?.name || "Student"}
      matricNo={user?.matricNo || user?.name || "—"}
    />
  );
}
