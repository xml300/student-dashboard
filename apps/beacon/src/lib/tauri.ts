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

export const isNativeTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

// ---------------------------------------------------------------------------
// Interactive Browser Preview Mock (used only when viewing Vite in a browser)
// ---------------------------------------------------------------------------
const nowSec = () => Math.floor(Date.now() / 1000);

let mockState: BeaconSnapshot = {
  state: "unregistered",
  profile: null,
  capabilities: {
    platform: "browser-preview",
    bluetoothAvailable: true,
    peripheralRoleSupported: true,
    permissionsGranted: true,
    detail:
      "Running in Browser Preview Mode (simulated BLE). Launch the native Windows or Android app for live GATT advertising.",
  },
  readCount: 0,
  lastSyncAt: null,
  lastSyncOk: null,
  lastError: null,
  logs: [
    {
      timestamp: nowSec(),
      level: "info",
      message: "Browser preview initialized. Register a beacon to test the dashboard.",
    },
  ],
};

const mockListeners = new Set<(snap: BeaconSnapshot) => void>();
let mockReadInterval: number | null = null;

function emitMock() {
  const copy: BeaconSnapshot = {
    ...mockState,
    profile: mockState.profile ? { ...mockState.profile } : null,
    capabilities: { ...mockState.capabilities },
    logs: [...mockState.logs],
  };
  mockListeners.forEach((cb) => cb(copy));
  return copy;
}

function pushMockLog(level: string, message: string) {
  mockState.logs = [
    ...mockState.logs.slice(-199),
    { timestamp: nowSec(), level, message },
  ];
}

function stopMockReads() {
  if (mockReadInterval !== null) {
    window.clearInterval(mockReadInterval);
    mockReadInterval = null;
  }
}

export const beaconApi = {
  getSnapshot: async (): Promise<BeaconSnapshot> => {
    if (isNativeTauri()) return invoke<BeaconSnapshot>("get_snapshot");
    return emitMock();
  },

  checkCapabilities: async (): Promise<BleCapabilities> => {
    if (isNativeTauri()) return invoke<BleCapabilities>("check_capabilities");
    pushMockLog("info", "Checked simulated Bluetooth capabilities.");
    emitMock();
    return mockState.capabilities;
  },

  registerDevice: async (args: RegisterArgs): Promise<BeaconSnapshot> => {
    if (isNativeTauri()) {
      return invoke<BeaconSnapshot>("register_device", { args });
    }
    const uuid =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : "3b9c855e-e529-49c7-bd95-9573b7b580a3";
    mockState.profile = {
      apiBaseUrl: args.apiBaseUrl.trim(),
      username: args.username.trim(),
      deviceId: 101,
      deviceUuid: uuid,
      serverName: args.serverName.trim(),
      deviceType: "Laptop",
      mode: args.mode,
      autoStartAdvertising: args.autoStartAdvertising,
    };
    mockState.state = args.autoStartAdvertising ? "advertising" : "idle";
    mockState.lastSyncAt = nowSec();
    mockState.lastSyncOk = true;
    pushMockLog(
      "info",
      `Registered preview beacon '${args.serverName.trim()}' (${uuid}).`
    );
    if (args.autoStartAdvertising) {
      return beaconApi.startBeacon();
    }
    return emitMock();
  },

  unregisterDevice: async (): Promise<BeaconSnapshot> => {
    if (isNativeTauri()) return invoke<BeaconSnapshot>("unregister_device");
    stopMockReads();
    mockState.profile = null;
    mockState.state = "unregistered";
    mockState.readCount = 0;
    mockState.lastSyncAt = null;
    mockState.lastSyncOk = null;
    pushMockLog("info", "Preview beacon unregistered.");
    return emitMock();
  },

  startBeacon: async (): Promise<BeaconSnapshot> => {
    if (isNativeTauri()) return invoke<BeaconSnapshot>("start_beacon");
    mockState.state = "advertising";
    mockState.lastSyncAt = nowSec();
    mockState.lastSyncOk = true;
    pushMockLog(
      "info",
      `Simulated BLE advertising active as '${mockState.profile?.serverName ?? "Beacon"}'.`
    );
    stopMockReads();
    mockReadInterval = window.setInterval(() => {
      mockState.readCount += 1;
      mockState.lastSyncAt = nowSec();
      pushMockLog(
        "info",
        `Served signed HMAC beacon token (simulated read #${mockState.readCount}).`
      );
      emitMock();
    }, 6000);
    return emitMock();
  },

  stopBeacon: async (): Promise<BeaconSnapshot> => {
    if (isNativeTauri()) return invoke<BeaconSnapshot>("stop_beacon");
    stopMockReads();
    mockState.state = mockState.profile ? "idle" : "unregistered";
    pushMockLog("info", "Simulated BLE advertising stopped.");
    return emitMock();
  },

  renameBeacon: async (newName: string): Promise<BeaconSnapshot> => {
    if (isNativeTauri()) {
      return invoke<BeaconSnapshot>("rename_beacon", { newName });
    }
    if (mockState.profile) {
      mockState.profile.serverName = newName.trim();
      pushMockLog("info", `Renamed beacon to '${newName.trim()}'.`);
    }
    return emitMock();
  },

  updateSettings: async (
    mode: BeaconMode,
    autoStartAdvertising: boolean
  ): Promise<BeaconSnapshot> => {
    if (isNativeTauri()) {
      return invoke<BeaconSnapshot>("update_settings", {
        args: { mode, autoStartAdvertising },
      });
    }
    if (mockState.profile) {
      mockState.profile.mode = mode;
      mockState.profile.autoStartAdvertising = autoStartAdvertising;
      pushMockLog(
        "info",
        `Updated profile to ${mode} (autoStart=${autoStartAdvertising}).`
      );
    }
    return emitMock();
  },

  subscribeState: async (
    cb: (snap: BeaconSnapshot) => void
  ): Promise<UnlistenFn> => {
    if (isNativeTauri()) {
      return listen<BeaconSnapshot>("beacon:state", (event) =>
        cb(event.payload)
      );
    }
    mockListeners.add(cb);
    return () => {
      mockListeners.delete(cb);
    };
  },
};
