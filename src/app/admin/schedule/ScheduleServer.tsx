import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { UserRole } from "@/types/auth";
import { getAssignedCourseCodes } from "@/data/queries/activity";
import { getAdminScheduleSessions } from "@/data/queries/schedule";
import { EmptyState } from "@/components/CivicPrimitives";
import LecturerScheduleClient from "./LecturerScheduleClient";

const ScheduleServer = async () => {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <EmptyState
        icon={<ShieldAlert />}
        title="Authentication Required"
        description="Please sign in to view the academic schedule."
        action={
          <Link href="/login" className="btn-primary min-h-[44px]">
            Sign in
          </Link>
        }
      />
    );
  }

  const isAdmin = user.roleId === UserRole.ADMIN;
  const lecturerAssigneeId = user.lecturerId ?? user.id;

  const scheduleRows = isAdmin
    ? await getAdminScheduleSessions()
    : await getAdminScheduleSessions(
        await getAssignedCourseCodes(lecturerAssigneeId)
      );

  const nowMs = Date.now();
  const formatted = scheduleRows.map((event) => {
    const start = event.startedAt;
    const startMs = start ? start.getTime() : null;
    const end =
      event.endedAt ??
      (start ? new Date(start.getTime() + (event.duration || 60) * 60_000) : null);
    const effectiveEndMs =
      event.endedAt?.getTime() ??
      (startMs !== null ? startMs + (event.duration || 60) * 60_000 : null);

    let derivedStatus = "scheduled";
    if (startMs !== null && startMs > nowMs) {
      derivedStatus = "scheduled";
    } else if (effectiveEndMs !== null && effectiveEndMs <= nowMs) {
      derivedStatus = "completed";
    } else if (startMs !== null && startMs <= nowMs) {
      derivedStatus = "live";
    } else if ((event.status || "").toLowerCase() === "completed") {
      derivedStatus = "completed";
    }

    return {
      id: event.id,
      title: event.title ?? event.courseCode ?? `Session #${event.id}`,
      date: start ? start.toISOString().split("T")[0] : "",
      startTime: start ? start.toISOString().split("T")[1]?.slice(0, 5) ?? "" : "",
      endTime: end ? end.toISOString().split("T")[1]?.slice(0, 5) ?? "" : "",
      location: event.courseCode ? `Hall · ${event.courseCode}` : "TBA",
      type: derivedStatus,
      courseCode: event.courseCode ?? "",
    };
  });

  return <LecturerScheduleClient initialEvents={formatted} isAdmin={isAdmin} />;
};

export default ScheduleServer;
