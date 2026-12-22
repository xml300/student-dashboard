import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { BeaconMode } from "@attendiq/shared";

export type BeaconLifecycleState =
  | "unregistered"
  | "idle"
  | "starting"
  | "advertising"
  | "error";

export interface BleCapabilities {
  platform: string;
  bluetoothAvailable: boolean;
  peripheralRoleSupported: boolean;
  permissionsGranted: boolean;
  detail: string;
}

export interface BeaconProfile {
  apiBaseUrl: string;
  username: string;
  deviceId: number;
  deviceUuid: string;
  serverName: string;
  deviceType: string;
  mode: BeaconMode;
  autoStartAdvertising: boolean;
}

export interface BeaconLogEntry {
  timestamp: number;
  level: string;
  message: string;
}

export interface BeaconSnapshot {
  state: BeaconLifecycleState;
  profile: BeaconProfile | null;
  capabilities: BleCapabilities;
  readCount: number;
  lastSyncAt: number | null;
  lastSyncOk: boolean | null;
  lastError: string | null;
  logs: BeaconLogEntry[];
}

export interface RegisterArgs {
  apiBaseUrl: string;
  username: string;
  serverName: string;
  mode: BeaconMode;
  autoStartAdvertising: boolean;
}

export const beaconApi = {
  getSnapshot: () => invoke<BeaconSnapshot>("get_snapshot"),
  checkCapabilities: () => invoke<BleCapabilities>("check_capabilities"),
  registerDevice: (args: RegisterArgs) =>
    invoke<BeaconSnapshot>("register_device", { args }),
  unregisterDevice: () => invoke<BeaconSnapshot>("unregister_device"),
  startBeacon: () => invoke<BeaconSnapshot>("start_beacon"),
  stopBeacon: () => invoke<BeaconSnapshot>("stop_beacon"),
  renameBeacon: (newName: string) =>
    invoke<BeaconSnapshot>("rename_beacon", { newName }),
  updateSettings: (mode: BeaconMode, autoStartAdvertising: boolean) =>
    invoke<BeaconSnapshot>("update_settings", {
      args: { mode, autoStartAdvertising },
    }),
  subscribeState: (cb: (snap: BeaconSnapshot) => void): Promise<UnlistenFn> =>
    listen<BeaconSnapshot>("beacon:state", (event) => cb(event.payload)),
};
