export const BEACON_DISCOVERY_SERVICE_UUID =
  "5ef2c791-2ed1-4222-80b1-575224a17970";

export const BEACON_TOKEN_CHARACTERISTIC_UUID =
  "bfc0c92f-317d-4ba9-976b-cc11ce77b4ca";

export const BEACON_TOKEN_TTL_SECONDS = 90;

export const BEACON_SIGNATURE_HEADER = "x-device-signature";
export const BEACON_TIMESTAMP_HEADER = "x-device-timestamp";

export type BeaconDeviceType = "Laptop" | "Phone";
export type BeaconMode = "personal" | "classroom";

export interface BeaconRegisterRequest {
  username: string;
  deviceType?: BeaconDeviceType;
}

export interface BeaconRegisterResponse {
  deviceId: number;
  deviceUuid: string;
  secretKey: string;
}

export type BeaconCommandAction =
  | "ping"
  | "start"
  | "stop"
  | "restart"
  | "rename";

export interface BeaconMessagesResponse {
  messages: string[];
}

export interface BeaconCommandResult {
  command: string;
  ok: boolean;
  message: string;
  timestamp: number;
}
