import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { db } from "@/data/db";
import { activities, courseAssignments } from "@/data/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { EmptyState } from "@/components/CivicPrimitives";
import LecturerAdminActivitiesClient, {
  ExtenActivity,
} from "./LecturerAdminActivitiesClient";

export const dynamic = "force-dynamic";

export default async function LecturerAdminActivitiesPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Authentication Required"
        description="Please sign in to inspect activity logs."
        action={
          <Link href="/login" className="btn-primary min-h-[44px]">
            Sign in
          </Link>
        }
      />
    );
  }

  const isAdmin = user.roleId === UserRole.ADMIN;
  const allActivities = await db
    .select()
    .from(activities)
    .orderBy(desc(activities.timestamp));

  let scopedRows = allActivities;
  if (!isAdmin) {
    const assignments = await db
      .select({ courseCode: courseAssignments.courseCode })
      .from(courseAssignments)
      .where(eq(courseAssignments.assigneeId, user.lecturerId ?? user.id));
    const codes = new Set(
      assignments
        .map((a) => a.courseCode?.toLowerCase())
        .filter((c): c is string => Boolean(c))
    );
    const uname = (user.name || "").toLowerCase();

    scopedRows = allActivities.filter((a) => {
      const affected = (a.affectedItem || "").toLowerCase();
      const details = (a.details || "").toLowerCase();
      if (uname && (details.includes(uname) || affected.includes(uname))) {
        return true;
      }
      for (const code of codes) {
        if (affected.includes(code) || details.includes(code)) return true;
      }
      return false;
    });
  }

  const formattedActivities: ExtenActivity[] = scopedRows.map((activity) => ({
    ...activity,
    id: activity.id,
    timestamp: activity.timestamp ? activity.timestamp.toISOString() : null,
    createdAt: activity.createdAt ? activity.createdAt.toISOString() : null,
    updatedAt: activity.updatedAt ? activity.updatedAt.toISOString() : null,
  }));

  return (
    <LecturerAdminActivitiesClient
      initialActivities={formattedActivities}
      isAdmin={isAdmin}
    />
  );
}
