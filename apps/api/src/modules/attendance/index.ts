import type { ApiModuleManifest } from "../../lib/moduleTypes";
import {
  attendanceRouter,
  adminAttendanceRouter,
  adminLectureSessionsRouter,
} from "./attendance.routes";

export const attendanceModule: ApiModuleManifest = {
  id: "attendance",
  v1: [{ path: "/attendance", router: attendanceRouter }],
  admin: [
    { path: "/attendance", router: adminAttendanceRouter },
    { path: "/lectureSessions", router: adminLectureSessionsRouter },
  ],
};

export { attendanceRouter, adminAttendanceRouter, adminLectureSessionsRouter };
