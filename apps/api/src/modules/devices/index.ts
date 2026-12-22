import type { ApiModuleManifest } from "../../lib/moduleTypes";
import {
  deviceRouter,
  adminDevicesRouter,
  deviceTelemetryRouter,
} from "./devices.routes";

export const devicesModule: ApiModuleManifest = {
  id: "devices",
  v1: [{ path: "/device", router: deviceRouter }],
  adminPublic: [{ path: "/devices", router: deviceTelemetryRouter }],
  admin: [{ path: "/devices", router: adminDevicesRouter }],
};

export { deviceRouter, adminDevicesRouter, deviceTelemetryRouter };
