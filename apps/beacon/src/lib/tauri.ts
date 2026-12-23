import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { BeaconMode } from "@attendiq/shared";

export type BeaconLifecycleState =
  | "unregistered"
  | "disconnected"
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
  connected: boolean;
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

export interface ActiveSessionInfo {
  id: number;
  courseCode: string;
  courseName: string;
  startedAt: string;
  duration: number;
  status: string;
}

export interface ActiveSessionSummary {
  attendees: number;
  totalStudents: number;
}

export interface SessionStudentRow {
  recordId: number;
  studentId: number;
  username: string;
  matricNo: string;
  attended: boolean;
  recordedAt: string | null;
}

export interface ActiveSessionPayload {
  session: ActiveSessionInfo | null;
  summary: ActiveSessionSummary;
  students: SessionStudentRow[];
}

export interface OverrideAttendanceArgs {
  sessionId: number;
  studentId: number;
  attended: boolean;
}

export interface OverrideAttendanceResult {
  sessionId: number;
  studentId: number;
  attended: boolean;
  recordedAt: string | null;
}

export const isNativeTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export function detectPlatform(capabilities?: BleCapabilities | null): "android" | "desktop" {
  const plat = capabilities?.platform?.toLowerCase() ?? "";
  if (plat === "android" || plat === "ios") return "android";
  if (typeof navigator !== "undefined" && /android/i.test(navigator.userAgent)) {
    return "android";
  }
  return "desktop";
}

// ---------------------------------------------------------------------------
// Interactive Browser Preview Mock (used only when viewing Vite in a browser)
// ---------------------------------------------------------------------------
const nowSec = () => Math.floor(Date.now() / 1000);

let mockState: BeaconSnapshot = {
  state: "unregistered",
  profile: null,
  capabilities: {
    platform: "windows",
    bluetoothAvailable: true,
    peripheralRoleSupported: true,
    permissionsGranted: true,
    detail: "Browser preview (simulated BLE).",
  },
  readCount: 0,
  lastSyncAt: null,
  lastSyncOk: null,
  lastError: null,
  logs: [
    {
      timestamp: nowSec(),
      level: "info",
      message: "Preview initialized.",
    },
  ],
};

let mockStudents: SessionStudentRow[] = [
  {
    recordId: 1,
    studentId: 101,
    username: "Amina Okafor",
    matricNo: "CSC/2023/001",
    attended: true,
    recordedAt: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
  },
  {
    recordId: 2,
    studentId: 102,
    username: "Chidi Eze",
    matricNo: "CSC/2023/014",
    attended: true,
    recordedAt: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
  },
  {
    recordId: 3,
    studentId: 103,
    username: "Fatima Bello",
    matricNo: "CSC/2023/022",
    attended: false,
    recordedAt: null,
  },
  {
    recordId: 4,
    studentId: 104,
    username: "Tunde Adeyemi",
    matricNo: "CSC/2023/039",
    attended: false,
    recordedAt: null,
  },
  {
    recordId: 5,
    studentId: 105,
    username: "Zainab Musa",
    matricNo: "CSC/2023/047",
    attended: true,
    recordedAt: new Date(Date.now() - 60 * 1000).toISOString(),
  },
];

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
    pushMockLog("info", "Checked Bluetooth capabilities.");
    emitMock();
    return mockState.capabilities;
  },

  registerDevice: async (args: RegisterArgs): Promise<BeaconSnapshot> => {
    if (isNativeTauri()) {
      return invoke<BeaconSnapshot>("register_device", { args });
    }
    const existingUuid = mockState.profile?.deviceUuid;
    const uuid =
      existingUuid ??
      (typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : "3b9c855e-e529-49c7-bd95-9573b7b580a3");
    mockState.profile = {
      apiBaseUrl: args.apiBaseUrl.trim(),
      username: args.username.trim(),
      deviceId: 0,
      deviceUuid: uuid,
      serverName: args.serverName.trim(),
      deviceType: "Laptop",
      mode: args.mode,
      autoStartAdvertising: args.autoStartAdvertising,
      connected: true,
    };
    mockState.state = args.autoStartAdvertising ? "advertising" : "idle";
    mockState.lastSyncAt = nowSec();
    mockState.lastSyncOk = true;
    pushMockLog(
      "info",
      `${existingUuid ? "Reconnected" : "Registered"} '${args.serverName.trim()}'.`
    );
    if (args.autoStartAdvertising) {
      return beaconApi.startBeacon();
    }
    return emitMock();
  },

  disconnectDevice: async (): Promise<BeaconSnapshot> => {
    if (isNativeTauri()) return invoke<BeaconSnapshot>("disconnect_device");
    stopMockReads();
    if (mockState.profile) {
      mockState.profile = { ...mockState.profile, connected: false };
      mockState.state = "disconnected";
    } else {
      mockState.state = "unregistered";
    }
    mockState.readCount = 0;
    mockState.lastSyncAt = null;
    mockState.lastSyncOk = null;
    pushMockLog("info", "Disconnected. Local device credentials retained.");
    return emitMock();
  },

  startBeacon: async (): Promise<BeaconSnapshot> => {
    if (isNativeTauri()) return invoke<BeaconSnapshot>("start_beacon");
    mockState.state = "advertising";
    mockState.lastSyncAt = nowSec();
    mockState.lastSyncOk = true;
    pushMockLog(
      "info",
      `Broadcasting as '${mockState.profile?.serverName ?? "Beacon"}'.`
    );
    stopMockReads();
    mockReadInterval = window.setInterval(() => {
      mockState.readCount += 1;
      mockState.lastSyncAt = nowSec();
      emitMock();
    }, 6000);
    return emitMock();
  },

  stopBeacon: async (): Promise<BeaconSnapshot> => {
    if (isNativeTauri()) return invoke<BeaconSnapshot>("stop_beacon");
    stopMockReads();
    mockState.state = mockState.profile
      ? mockState.profile.connected
        ? "idle"
        : "disconnected"
      : "unregistered";
    pushMockLog("info", "Broadcasting stopped.");
    return emitMock();
  },

  renameBeacon: async (newName: string): Promise<BeaconSnapshot> => {
    if (isNativeTauri()) {
      return invoke<BeaconSnapshot>("rename_beacon", { newName });
    }
    if (mockState.profile) {
      mockState.profile.serverName = newName.trim();
      pushMockLog("info", `Renamed to '${newName.trim()}'.`);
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
      pushMockLog("info", `Updated mode to ${mode}.`);
    }
    return emitMock();
  },

  getActiveSession: async (): Promise<ActiveSessionPayload> => {
    if (isNativeTauri()) {
      return invoke<ActiveSessionPayload>("get_active_session");
    }
    const attendees = mockStudents.filter((s) => s.attended).length;
    return {
      session: {
        id: 42,
        courseCode: "CSC 301",
        courseName: "Data Structures & Algorithms",
        startedAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
        duration: 45,
        status: "open",
      },
      summary: {
        attendees,
        totalStudents: mockStudents.length,
      },
      students: mockStudents.map((s) => ({ ...s })),
    };
  },

  overrideAttendance: async (
    args: OverrideAttendanceArgs
  ): Promise<OverrideAttendanceResult> => {
    if (isNativeTauri()) {
      return invoke<OverrideAttendanceResult>("override_attendance", { args });
    }
    const recordedAt = args.attended ? new Date().toISOString() : null;
    mockStudents = mockStudents.map((s) =>
      s.studentId === args.studentId
        ? { ...s, attended: args.attended, recordedAt }
        : s
    );
    pushMockLog(
      "info",
      `Manual override: student #${args.studentId} marked ${args.attended ? "present" : "absent"}.`
    );
    emitMock();
    return {
      sessionId: args.sessionId,
      studentId: args.studentId,
      attended: args.attended,
      recordedAt,
    };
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
