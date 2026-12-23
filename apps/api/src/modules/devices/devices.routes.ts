import crypto from "node:crypto";
import { Router, type Request } from "express";
import { and, desc, eq } from "drizzle-orm";
import multer from "multer";
import {
  Activities,
  AuthorizedDevices,
  LectureSessions,
  Users,
  attendanceRecords,
  attendanceRooms,
  courses,
  db,
  getCourseAttendanceWithStudents,
  getDeviceDetailExtras,
  getStaffDevicesApi,
  lectureSessions,
} from "@attendiq/db";
import {
  AppError,
  AttendanceStatus,
  BEACON_SIGNATURE_HEADER,
  BEACON_TIMESTAMP_HEADER,
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UserRole,
  oneOf,
  optionalString,
  requirePositiveInt,
  requireString,
} from "@attendiq/shared";
import { recordAuditLog } from "@/lib/audit";
import { verifyDeviceTelemetryRequest } from "@/lib/beaconCrypto";
import { sendSuccess } from "@/lib/response";
import { isSessionOpen } from "@/utils/sessions";
import {
  requireAuth,
  requireStudent,
} from "@/middleware/auth";

export const deviceRouter = Router();
export const adminDevicesRouter = Router();
export const deviceTelemetryRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const MOBILE_UA_RE =
  /android|iphone|ipod|ipad|iemobile|blackberry|opera mini|mobile/i;
const DEVICE_TYPES = ["Laptop", "Phone"] as const;
const DEVICE_ACTIONS = [
  "ping",
  "restart",
  "start",
  "stop",
  "rename",
  "edit",
  "delete",
] as const;

// Ephemeral in-memory queues (safe in long-lived Express; ready for Redis if scaled horizontally)
const deviceMessages: Record<string, { message: string; timestamp: number }[]> =
  {};
const deviceResponses: Record<
  string,
  { response: unknown; timestamp: number }[]
> = {};

function enqueueDeviceMessage(deviceUuid: string, message: string) {
  if (!deviceMessages[deviceUuid]) deviceMessages[deviceUuid] = [];
  deviceMessages[deviceUuid].push({ message, timestamp: Date.now() });
}

async function assertTelemetryAuth(req: Request, deviceUuid: string) {
  const device = await AuthorizedDevices.getByUuid(deviceUuid);
  if (!device?.secretKey) return;
  const sigHeader = req.headers[BEACON_SIGNATURE_HEADER];
  const tsHeader = req.headers[BEACON_TIMESTAMP_HEADER];
  const sig = typeof sigHeader === "string" ? sigHeader : undefined;
  const ts = typeof tsHeader === "string" ? tsHeader : undefined;
  if (!verifyDeviceTelemetryRequest(deviceUuid, ts, sig, device.secretKey)) {
    throw new ForbiddenError("Invalid or expired beacon signature");
  }
}

function inferDeviceType(req: Request): "Phone" | "Laptop" {
  const chMobile = req.headers["sec-ch-ua-mobile"];
  if (chMobile === "?1") return "Phone";
  const userAgent =
    typeof req.headers["user-agent"] === "string"
      ? req.headers["user-agent"]
      : "";
  return MOBILE_UA_RE.test(userAgent) ? "Phone" : "Laptop";
}

function buildDeviceTokenImage(uuid: string): string | undefined {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createCanvas } = require("canvas") as typeof import("canvas");
    const hex = uuid.replace(/-/g, "");
    const bytes: number[] = [];
    for (let i = 0; i < hex.length; i += 2) {
      bytes.push(parseInt(hex.slice(i, i + 2), 16));
    }
    const width = 16;
    const height = 1;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");
    const imgData = ctx.createImageData(width, height);
    for (let i = 0; i < 16; i++) {
      imgData.data[i * 4 + 0] = bytes[i];
      imgData.data[i * 4 + 1] = 0;
      imgData.data[i * 4 + 2] = 0;
      imgData.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL();
  } catch {
    return undefined;
  }
}

// --- Student Device Routes (/api/v1/device) ---

// GET /api/v1/device/summary (student self-fetching widget endpoint)
deviceRouter.get("/summary", requireStudent, async (req, res) => {
  const device = await AuthorizedDevices.getLatestByUserId(req.user!.id);
  return sendSuccess(res, { device: device ?? null });
});

deviceRouter.get("/authorize", requireStudent, async (req, res) => {
  const user = req.user!;
  const [existingDevice] = await AuthorizedDevices.getByUserId(user.id);

  if (!existingDevice) {
    throw new NotFoundError(
      "No authorized device found. Authorize your device before checking in."
    );
  }

  let etag = "";
  if (existingDevice.authorizedAt) {
    etag = existingDevice.authorizedAt.toISOString();
    if (req.headers["if-none-match"] === etag) {
      res.setHeader("ETag", etag);
      return res.status(304).end();
    }
    res.setHeader("ETag", etag);
  }

  return sendSuccess(res, {
    uuid: existingDevice.uuid,
    type: existingDevice.type,
    status: existingDevice.status,
    authorizedAt: existingDevice.authorizedAt,
  });
});

deviceRouter.post("/authorize", requireStudent, async (req, res) => {
  const user = req.user!;
  const [existingDevice] = await AuthorizedDevices.getByUserId(user.id);
  if (existingDevice) {
    if (existingDevice.authorizedAt) {
      res.setHeader("ETag", existingDevice.authorizedAt.toISOString());
    }
    return sendSuccess(res, {
      uuid: existingDevice.uuid,
      type: existingDevice.type,
      status: existingDevice.status,
      authorizedAt: existingDevice.authorizedAt,
    });
  }

  const uuid = crypto.randomUUID();
  const image = buildDeviceTokenImage(uuid);
  const deviceType = inferDeviceType(req);

  const newDevice = await AuthorizedDevices.create({
    userId: user.id,
    uuid,
    type: deviceType,
    status: "active",
  });

  if (!newDevice || !newDevice.authorizedAt) {
    throw new AppError("Failed to create device", 500, "INTERNAL_ERROR");
  }

  await Promise.all([
    Activities.create({
      userId: user.id,
      category: "Device Management",
      action: "Authorized device",
      affectedItem: newDevice.uuid,
      details: `Student ${user.matricNo ?? user.name} authorized ${deviceType} (${newDevice.uuid})`,
    }),
    recordAuditLog(req, user, {
      action: "device.authorized",
      entityType: "device",
      entityId: newDevice.uuid,
      metadata: {
        deviceType,
        matricNo: user.matricNo ?? null,
      },
    }),
  ]);

  res.setHeader("ETag", newDevice.authorizedAt.toISOString());
  return sendSuccess(
    res,
    {
      uuid,
      image,
      type: newDevice.type,
      status: newDevice.status,
      authorizedAt: newDevice.authorizedAt,
    },
    { status: 201 }
  );
});

deviceRouter.delete("/authorize", requireStudent, async (req, res) => {
  const user = req.user!;
  const deleted = await AuthorizedDevices.deleteByUserId(user.id);

  if (deleted.length === 0) {
    throw new NotFoundError("No authorized device found");
  }

  await Promise.all([
    Activities.create({
      userId: user.id,
      category: "Device Management",
      action: "Deauthorized device",
      affectedItem: deleted[0].uuid,
      details: `Student ${user.matricNo ?? user.name} deauthorized device ${deleted[0].uuid}`,
    }),
    recordAuditLog(req, user, {
      action: "device.deauthorized",
      entityType: "device",
      entityId: deleted[0].uuid,
      metadata: {
        matricNo: user.matricNo ?? null,
      },
    }),
  ]);

  return sendSuccess(res, {
    deauthorized: true,
    uuid: deleted[0].uuid,
  });
});

deviceRouter.post(
  "/validate",
  requireAuth,
  upload.single("image"),
  async (req, res) => {
    if (!req.file?.buffer) {
      throw new BadRequestError("Missing image file", { valid: false });
    }

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createCanvas, loadImage } = require("canvas") as typeof import("canvas");
    const img = await loadImage(req.file.buffer);
    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, img.width, img.height);

    let hex = "";
    for (let i = 0; i < 16; i++) {
      hex += imgData.data[i * 4].toString(16).padStart(2, "0");
    }
    const uuid = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
    const uuidRegex =
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
    const valid = uuidRegex.test(uuid);

    return sendSuccess(res, { valid, uuid: valid ? uuid : null });
  }
);

// --- Admin Device Routes (/api/v1/admin/devices) ---

// GET /api/v1/admin/devices/summary (admin/staff self-fetching widget endpoint)
adminDevicesRouter.get("/summary", async (req, res) => {
  const user = req.user!;
  const isAdmin = user.roleId === UserRole.ADMIN;
  const [allDevices, myDevices] = await Promise.all([
    isAdmin ? AuthorizedDevices.get() : Promise.resolve([]),
    AuthorizedDevices.getByUserId(user.id),
  ]);

  const activeAll = allDevices.filter(
    (d) => (d.status ?? "").toLowerCase() === "active"
  ).length;
  const activeMine = myDevices.filter(
    (d) => (d.status ?? "").toLowerCase() === "active"
  ).length;

  return sendSuccess(res, {
    scope: isAdmin ? "admin" : "staff",
    totalDevices: isAdmin ? allDevices.length : myDevices.length,
    activeDevices: isAdmin ? activeAll : activeMine,
    myDevices: myDevices.map((d) => ({
      id: d.id,
      name: d.uuid,
      type: d.type,
      lastUsed: d.updatedAt,
      status: d.status,
      location: "",
    })),
  });
});

adminDevicesRouter.get("/", async (req, res) => {
  const staffDevices = await getStaffDevicesApi(req.user!.id);
  return sendSuccess(res, staffDevices);
});

adminDevicesRouter.post("/", async (req, res) => {
  const user = req.user!;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const type =
    body.type === undefined || body.type === null
      ? undefined
      : oneOf(body.type, DEVICE_TYPES, "Device type must be Laptop or Phone");
  const status = optionalString(body, "status") ?? "active";

  const created = await AuthorizedDevices.create({
    userId: user.id,
    uuid: crypto.randomUUID(),
    type,
    status,
  });
  const newDevice = { deviceId: created.id, uuid: created.uuid };

  await Promise.all([
    Activities.create({
      userId: user.id,
      category: "Device Management",
      action: "Registered new device",
      affectedItem: newDevice.uuid,
      details: `Device ${newDevice.uuid} registered for lecturer #${user}`,
    }),
    recordAuditLog(req, user, {
      action: "device.registered",
      entityType: "device",
      entityId: newDevice.uuid,
      metadata: {
        deviceId: newDevice.deviceId,
        type: type ?? null,
        status,
      },
    }),
  ]);

  return sendSuccess(res, newDevice, { status: 201 });
});

adminDevicesRouter.get("/:deviceId", async (req, res) => {
  const deviceId = requirePositiveInt(
    req.params.deviceId,
    "deviceId",
    "Device ID required"
  );

  const device = await AuthorizedDevices.getById(deviceId);
  if (!device) {
    throw new NotFoundError("Device not found");
  }

  const { assignedCourses, deviceActivities, fallbackSessions } =
    await getDeviceDetailExtras(device.uuid, device.userId);

  let recentActivity: Array<{
    event: string;
    timestamp: Date | null;
    status: string;
    details?: string;
    category?: string;
  }> = [];

  if (deviceActivities.length) {
    recentActivity = deviceActivities.map((a) => ({
      event: a.action,
      timestamp: a.timestamp,
      status: "success",
      details: a.details,
      category: a.category,
    }));
  } else if (fallbackSessions.length) {
    recentActivity = fallbackSessions.map((s) => ({
      event: `Session ${s.sessionId} for course ${s.courseCode}`,
      timestamp: s.event,
      status: "success",
    }));
  }

  return sendSuccess(res, {
    id: device.id,
    name: device.uuid,
    type: device.type || "Tablet",
    model: device.uuid,
    status: device.status || "active",
    lastSync: recentActivity.length ? recentActivity[0].timestamp : "",
    lastUsed: recentActivity.length ? recentActivity[0].timestamp : "",
    assignedCourses,
    recentActivity,
  });
});

adminDevicesRouter.post(
  "/:deviceId/actions",
  async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (!req.params.deviceId) {
      throw new BadRequestError("Device ID required");
    }
    if (!body.action) {
      throw new BadRequestError("Action required");
    }
    const action = oneOf(body.action, DEVICE_ACTIONS, "Unknown action");
    const numericId = Number.parseInt(req.params.deviceId, 10);
    const device = Number.isFinite(numericId)
      ? await AuthorizedDevices.getById(numericId)
      : await AuthorizedDevices.getByUuid(req.params.deviceId);

    switch (action) {
      case "ping":
        if (device) enqueueDeviceMessage(device.uuid, "ping");
        return sendSuccess(res, { message: "Ping sent successfully!" });
      case "restart":
        if (device) enqueueDeviceMessage(device.uuid, "restart");
        return sendSuccess(res, { message: "Device restart queued." });
      case "start":
        if (device) enqueueDeviceMessage(device.uuid, "start");
        return sendSuccess(res, { message: "Device start queued." });
      case "stop":
        if (device) enqueueDeviceMessage(device.uuid, "stop");
        return sendSuccess(res, { message: "Device stop queued." });
      case "rename": {
        const newName = requireString(body, "name", "New device name required").trim();
        if (device) enqueueDeviceMessage(device.uuid, `rename:${newName}`);
        return sendSuccess(res, { message: `Rename to '${newName}' queued.` });
      }
      case "edit":
        return sendSuccess(res, { message: "Device details updated." });
      case "delete":
        if (device) {
          enqueueDeviceMessage(device.uuid, "stop");
          await AuthorizedDevices.delete(device.id);
        }
        return sendSuccess(res, { message: "Device deleted." });
    }
  }
);

deviceTelemetryRouter.post(
  "/register",
  upload.none(),
  async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const username = requireString(
      body,
      "username",
      "Lecturer username required"
    ).trim();
    const rawType = optionalString(body, "deviceType");
    const deviceType =
      rawType === "Phone" || rawType === "Laptop" ? rawType : "Laptop";

    const user = await Users.getByUsername(username);
    if (!user) {
      throw new NotFoundError("User not found");
    }
    if (user.roleId !== UserRole.LECTURER && user.roleId !== UserRole.ADMIN) {
      throw new NotFoundError("Lecturer not found");
    }

    const deviceUuid = crypto.randomUUID();
    const secretKey = crypto.randomBytes(32).toString("hex");
    const created = await AuthorizedDevices.create({
      userId: user.id,
      uuid: deviceUuid,
      type: deviceType,
      status: "active",
      secretKey,
    });

    await Activities.create({
      userId: user.id,
      category: "Device Management",
      action: "Registered hardware device",
      affectedItem: deviceUuid,
      details: `Device ${deviceUuid} (${deviceType}) registered for ${user.username}`,
    });

    return sendSuccess(
      res,
      {
        deviceId: created.id,
        deviceUuid,
        secretKey,
      },
      { status: 201 }
    );
  }
);

deviceTelemetryRouter.post("/:deviceId/messages", async (req, res) => {
  const deviceId = String(req.params.deviceId || "");
  if (!deviceId) throw new BadRequestError("Device ID required");

  const body = (req.body ?? {}) as Record<string, unknown>;
  const message = requireString(
    body,
    "message",
    "Device ID and message required"
  );

  enqueueDeviceMessage(deviceId, message);

  return sendSuccess(res, { queued: true });
});

deviceTelemetryRouter.get("/:deviceId/messages", async (req, res) => {
  const deviceId = String(req.params.deviceId || "");
  if (!deviceId) throw new BadRequestError("Device ID required");
  await assertTelemetryAuth(req, deviceId);

  const now = Date.now();
  const validMessages = (deviceMessages[deviceId] || []).filter(
    (m) => now - m.timestamp <= 30000
  );
  // Drain delivered messages so commands are not executed repeatedly
  deviceMessages[deviceId] = [];

  return sendSuccess(res, {
    messages: validMessages.map((m) => m.message),
  });
});

deviceTelemetryRouter.post("/:deviceId/responses", async (req, res) => {
  const deviceId = String(req.params.deviceId || "");
  if (!deviceId) throw new BadRequestError("Device ID required");
  await assertTelemetryAuth(req, deviceId);

  const body = (req.body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(body.response)) {
    throw new BadRequestError("Device ID and response required");
  }

  if (!deviceResponses[deviceId]) deviceResponses[deviceId] = [];
  for (const item of body.response) {
    deviceResponses[deviceId].push({ response: item, timestamp: Date.now() });
  }

  return sendSuccess(res, { recorded: true });
});

deviceTelemetryRouter.get("/:deviceId/responses", async (req, res) => {
  const deviceId = String(req.params.deviceId || "");
  if (!deviceId) throw new BadRequestError("Device ID required");

  const now = Date.now();
  const validResponses = (deviceResponses[deviceId] || []).filter(
    (r) => now - r.timestamp <= 30000
  );
  deviceResponses[deviceId] = validResponses;

  return sendSuccess(res, {
    responses: validResponses.map((r) => r.response),
  });
});

// GET /api/v1/admin/devices/:deviceId/active-session
// Beacon-authenticated (HMAC) read-only view of the currently open session & roster
deviceTelemetryRouter.get("/:deviceId/active-session", async (req, res) => {
  const deviceId = String(req.params.deviceId || "");
  if (!deviceId) throw new BadRequestError("Device ID required");
  await assertTelemetryAuth(req, deviceId);

  const candidates = await db
    .select({
      session: lectureSessions,
      course: courses,
    })
    .from(attendanceRooms)
    .innerJoin(
      lectureSessions,
      eq(attendanceRooms.sessionId, lectureSessions.id)
    )
    .leftJoin(courses, eq(lectureSessions.courseCode, courses.code))
    .where(eq(attendanceRooms.deviceUUID, deviceId))
    .orderBy(desc(lectureSessions.createdAt))
    .limit(5);

  const active = candidates.find((row) => isSessionOpen(row.session));
  if (!active || !active.session.courseCode) {
    return sendSuccess(res, {
      session: null,
      summary: { attendees: 0, totalStudents: 0 },
      students: [],
    });
  }

  const { session, course } = active;
  const rows = await getCourseAttendanceWithStudents(
    session.courseCode!,
    session.id
  );

  const students = rows
    .map((row) => ({
      recordId: row.recordId,
      studentId: row.studentId ?? 0,
      username: row.username || row.matricNo,
      matricNo: row.matricNo,
      attended: (row.record ?? 0) === AttendanceStatus.PRESENT,
      recordedAt: row.recordedAt ? row.recordedAt.toISOString() : null,
    }))
    .sort((a, b) => a.username.localeCompare(b.username));

  const totalStudents = students.length;
  const attendees = students.filter((s) => s.attended).length;

  return sendSuccess(res, {
    session: {
      id: session.id,
      courseCode: session.courseCode,
      courseName: course?.name ?? session.courseCode,
      startedAt: session.startedAt.toISOString(),
      duration: session.duration,
      status: session.status,
    },
    summary: {
      attendees,
      totalStudents,
    },
    students,
  });
});

// PATCH /api/v1/admin/devices/:deviceId/sessions/:sessionId/attendance
// Beacon-authenticated (HMAC) manual override for a student's check-in status
deviceTelemetryRouter.patch(
  "/:deviceId/sessions/:sessionId/attendance",
  async (req, res) => {
    const deviceId = String(req.params.deviceId || "");
    if (!deviceId) throw new BadRequestError("Device ID required");
    await assertTelemetryAuth(req, deviceId);

    const sessionId = requirePositiveInt(req.params.sessionId, "sessionId");
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = requirePositiveInt(body.studentId, "studentId");
    if (typeof body.attended !== "boolean") {
      throw new BadRequestError("attended (boolean) is required");
    }
    const attended = body.attended;

    const [room] = await db
      .select({ id: attendanceRooms.id })
      .from(attendanceRooms)
      .where(
        and(
          eq(attendanceRooms.sessionId, sessionId),
          eq(attendanceRooms.deviceUUID, deviceId)
        )
      )
      .limit(1);

    if (!room) {
      throw new ForbiddenError("This beacon is not linked to that session");
    }

    const session = await LectureSessions.getById(sessionId);
    if (!session || !isSessionOpen(session)) {
      throw new BadRequestError("Attendance session is closed");
    }

    const statusValue = attended
      ? AttendanceStatus.PRESENT
      : AttendanceStatus.ABSENT;
    const now = new Date();
    const existing = await LectureSessions.getRecordByStudentId(
      sessionId,
      studentId
    );

    if (existing) {
      await db
        .update(attendanceRecords)
        .set({
          record: statusValue,
          recordedAt: attended ? now : null,
        })
        .where(eq(attendanceRecords.id, existing.id));
    } else {
      await LectureSessions.markRecord(sessionId, studentId, statusValue);
    }

    const device = await AuthorizedDevices.getByUuid(deviceId);
    const owner = device ? await Users.getById(device.userId) : null;
    if (owner) {
      await Promise.all([
        Activities.create({
          userId: owner.id,
          courseCode: session.courseCode ?? undefined,
          category: "Attendance",
          action: attended
            ? "Manual check-in override (Beacon)"
            : "Manual absence override (Beacon)",
          affectedItem: `session:${sessionId}/student:${studentId}`,
          details: `Beacon ${deviceId} marked student #${studentId} as ${attended ? "present" : "absent"} in session ${sessionId}`,
        }),
        recordAuditLog(
          req,
          { id: owner.id, roleId: owner.roleId },
          {
            action: "attendance.manual_override",
            entityType: "attendance",
            entityId: `${sessionId}:${studentId}`,
            metadata: {
              sessionId,
              studentId,
              attended,
              deviceUuid: deviceId,
            },
          }
        ),
      ]);
    }

    return sendSuccess(res, {
      sessionId,
      studentId,
      attended,
      recordedAt: attended ? now.toISOString() : null,
    });
  }
);
