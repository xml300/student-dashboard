import crypto from "node:crypto";
import { Router, type Request } from "express";
import multer from "multer";
import {
  Activities,
  AuthorizedDevices,
  getDeviceDetailExtras,
  getStaffDevicesApi,
} from "@attendiq/db";
import {
  AppError,
  BadRequestError,
  NotFoundError,
  UserRole,
  oneOf,
  optionalString,
  requirePositiveInt,
  requireString,
} from "@attendiq/shared";
import { recordAuditLog } from "../../core/audit";
import { sendSuccess } from "../../core/response";
import {
  requireAuth,
  requireStudent,
} from "../../core/middleware/auth";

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
const DEVICE_ACTIONS = ["ping", "restart", "edit", "delete"] as const;

// Ephemeral in-memory queues (safe in long-lived Express; ready for Redis if scaled horizontally)
const deviceMessages: Record<string, { message: string; timestamp: number }[]> =
  {};
const deviceResponses: Record<
  string,
  { response: string[]; timestamp: number }[]
> = {};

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
      details: `Device ${newDevice.uuid} registered for lecturer ${user.name}`,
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

    switch (action) {
      case "ping":
        return sendSuccess(res, { message: "Ping sent successfully!" });
      case "restart":
        return sendSuccess(res, { message: "Device restarted successfully!" });
      case "edit":
        return sendSuccess(res, { message: "Device details updated." });
      case "delete":
        return sendSuccess(res, { message: "Device deleted." });
    }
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

  if (!deviceMessages[deviceId]) deviceMessages[deviceId] = [];
  deviceMessages[deviceId].push({ message, timestamp: Date.now() });

  return sendSuccess(res, { queued: true });
});

deviceTelemetryRouter.get("/:deviceId/messages", async (req, res) => {
  const deviceId = String(req.params.deviceId || "");
  if (!deviceId) throw new BadRequestError("Device ID required");

  const now = Date.now();
  const validMessages = (deviceMessages[deviceId] || []).filter(
    (m) => now - m.timestamp <= 30000
  );
  deviceMessages[deviceId] = validMessages;

  return sendSuccess(res, {
    messages: validMessages.map((m) => m.message),
  });
});

deviceTelemetryRouter.post("/:deviceId/responses", async (req, res) => {
  const deviceId = String(req.params.deviceId || "");
  if (!deviceId) throw new BadRequestError("Device ID required");

  const body = (req.body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(body.response)) {
    throw new BadRequestError("Device ID and response required");
  }

  if (!deviceResponses[deviceId]) deviceResponses[deviceId] = [];
  for (const item of body.response as string[][]) {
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
