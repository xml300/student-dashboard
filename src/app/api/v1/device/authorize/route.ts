import { NextResponse } from "next/server";
import { createCanvas } from "canvas";
import { Activities } from "@/data/models/activities";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import { recordAuditLog } from "@/lib/audit";
import {
  studentRoute,
  apiSuccess,
  AppError,
  NotFoundError,
} from "@/lib/api/handler";

const MOBILE_UA_RE =
  /android|iphone|ipod|ipad|iemobile|blackberry|opera mini|mobile/i;

function inferDeviceType(request: Request): "Phone" | "Laptop" {
  const chMobile = request.headers.get("sec-ch-ua-mobile");
  if (chMobile === "?1") return "Phone";
  const userAgent = request.headers.get("user-agent") ?? "";
  return MOBILE_UA_RE.test(userAgent) ? "Phone" : "Laptop";
}

function buildDeviceTokenImage(uuid: string): string {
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
}

export const GET = studentRoute().handle(async (request, { user }) => {
  const [existingDevice] = await AuthorizedDevices.getByUserId(user.id);

  if (!existingDevice) {
    throw new NotFoundError(
      "No authorized device found. Authorize your device before checking in."
    );
  }

  let etag = "";
  if (existingDevice.authorizedAt) {
    etag = existingDevice.authorizedAt.toISOString();
    if (request.headers.get("If-None-Match") === etag) {
      return new NextResponse(null, { status: 304, headers: { ETag: etag } });
    }
  }

  return apiSuccess(
    {
      uuid: existingDevice.uuid,
      type: existingDevice.type,
      status: existingDevice.status,
      authorizedAt: existingDevice.authorizedAt,
    },
    { status: 200, headers: etag ? { ETag: etag } : undefined }
  );
});

export const POST = studentRoute().handle(async (request, { user }) => {
  const [existingDevice] = await AuthorizedDevices.getByUserId(user.id);
  if (existingDevice) {
    const etag = existingDevice.authorizedAt
      ? existingDevice.authorizedAt.toISOString()
      : "";
    return apiSuccess(
      {
        uuid: existingDevice.uuid,
        type: existingDevice.type,
        status: existingDevice.status,
        authorizedAt: existingDevice.authorizedAt,
      },
      { status: 200, headers: etag ? { ETag: etag } : undefined }
    );
  }

  const uuid = crypto.randomUUID();
  const image = buildDeviceTokenImage(uuid);
  const deviceType = inferDeviceType(request);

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
    recordAuditLog(request, user, {
      action: "device.authorized",
      entityType: "device",
      entityId: newDevice.uuid,
      metadata: {
        deviceType,
        matricNo: user.matricNo ?? null,
      },
    }),
  ]);

  const etag = newDevice.authorizedAt.toISOString();

  return apiSuccess(
    {
      uuid,
      image,
      type: newDevice.type,
      status: newDevice.status,
      authorizedAt: newDevice.authorizedAt,
    },
    { status: 201, headers: { ETag: etag } }
  );
});

export const DELETE = studentRoute().handle(async (req, { user }) => {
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

  return apiSuccess({
    deauthorized: true,
    uuid: deleted[0].uuid,
  });
});
