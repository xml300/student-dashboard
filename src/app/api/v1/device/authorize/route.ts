import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { createCanvas } from "canvas";
import { getCurrentUser } from "@/lib/auth";
import { AuthorizedDevices } from "@/data/models/authorized-devices";
import {
  createApiHandler,
  apiSuccess,
  AppError,
  ForbiddenError,
} from "@/lib/api/handler";

export const GET = createApiHandler(async (request) => {
  const user = await getCurrentUser();

  if (!user || !user.studentId) {
    throw new ForbiddenError("Forbidden");
  }

  const [existingDevice] = await AuthorizedDevices.getByUserId(user.id);

  if (existingDevice) {
    let etag = "";
    if (existingDevice.authorizedAt) {
      etag = existingDevice.authorizedAt.toISOString();
      if (request.headers.get("If-None-Match") === etag) {
        return new NextResponse(null, { status: 304, headers: { ETag: etag } });
      }
    }
    return apiSuccess(
      { uuid: existingDevice.uuid },
      { status: 200, headers: { ETag: etag } }
    );
  }

  const uuid = uuidv4();
  const hex = uuid.replace(/-/g, "");
  const bytes = [];
  for (let i = 0; i < hex.length; i += 2) {
    bytes.push(parseInt(hex.slice(i, i + 2), 16));
  }
  const width = 16,
    height = 1;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  const imgData = ctx.createImageData(width, height);
  for (let i = 0; i < 16; i++) {
    imgData.data[i * 4 + 0] = bytes[i]; // R
    imgData.data[i * 4 + 1] = 0; // G
    imgData.data[i * 4 + 2] = 0; // B
    imgData.data[i * 4 + 3] = 255; // A
  }
  ctx.putImageData(imgData, 0, 0);
  const image = canvas.toDataURL();

  const newDevice = await AuthorizedDevices.create({
    userId: user.id,
    uuid,
    type: "Laptop",
    status: "active",
  });

  if (!newDevice || !newDevice.authorizedAt) {
    throw new AppError("Failed to create device", 500, "INTERNAL_ERROR");
  }

  const etag = newDevice.authorizedAt.toISOString();

  return apiSuccess({ uuid, image }, { status: 200, headers: { ETag: etag } });
});
