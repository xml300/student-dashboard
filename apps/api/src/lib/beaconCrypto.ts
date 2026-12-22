import crypto from "node:crypto";
import { BEACON_TOKEN_TTL_SECONDS } from "@attendiq/shared";

function base64UrlEncode(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

function hmacSha256Base64Url(value: string, secretKey: string): string {
  return crypto
    .createHmac("sha256", secretKey)
    .update(value, "utf8")
    .digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Generates a time-sensitive HMAC-SHA256 BLE beacon token:
 * `<base64url(deviceUuid)>.<base64url(unixSeconds)>.<base64url(hmacSha256)>`
 */
export function generateBeaconToken(
  deviceUuid: string,
  secretKey: string,
  timestampSec: number = Math.floor(Date.now() / 1000)
): string {
  const payload = base64UrlEncode(deviceUuid);
  const timestamp = base64UrlEncode(String(timestampSec));
  const unsigned = `${payload}.${timestamp}`;
  const signature = hmacSha256Base64Url(unsigned, secretKey);
  return `${unsigned}.${signature}`;
}

export interface VerifyBeaconTokenResult {
  valid: boolean;
  deviceUuid?: string;
  timestamp?: number;
  reason?: string;
}

export function verifyBeaconToken(
  token: string,
  secretKey: string,
  expectedDeviceUuid?: string,
  nowSec: number = Math.floor(Date.now() / 1000),
  ttlSeconds: number = BEACON_TOKEN_TTL_SECONDS
): VerifyBeaconTokenResult {
  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    return { valid: false, reason: "Malformed beacon token" };
  }

  const [payloadB64, timestampB64, signature] = parts;
  const unsigned = `${payloadB64}.${timestampB64}`;
  const expectedSig = hmacSha256Base64Url(unsigned, secretKey);
  if (!safeEqual(signature, expectedSig)) {
    return { valid: false, reason: "Invalid beacon signature" };
  }

  const deviceUuid = base64UrlDecode(payloadB64);
  const timestamp = Number.parseInt(base64UrlDecode(timestampB64), 10);
  if (!Number.isFinite(timestamp)) {
    return { valid: false, reason: "Invalid beacon timestamp" };
  }

  if (Math.abs(nowSec - timestamp) > ttlSeconds) {
    return { valid: false, deviceUuid, timestamp, reason: "Beacon token expired" };
  }

  if (
    expectedDeviceUuid &&
    deviceUuid.toLowerCase() !== expectedDeviceUuid.toLowerCase()
  ) {
    return {
      valid: false,
      deviceUuid,
      timestamp,
      reason: "Beacon UUID mismatch",
    };
  }

  return { valid: true, deviceUuid, timestamp };
}

export function signDeviceTelemetryRequest(
  deviceUuid: string,
  timestampSec: number,
  secretKey: string
): string {
  return hmacSha256Base64Url(`${deviceUuid}.${timestampSec}`, secretKey);
}

export function verifyDeviceTelemetryRequest(
  deviceUuid: string,
  timestampHeader: string | undefined,
  signatureHeader: string | undefined,
  secretKey: string,
  nowSec: number = Math.floor(Date.now() / 1000)
): boolean {
  if (!timestampHeader || !signatureHeader) return false;
  const timestamp = Number.parseInt(timestampHeader, 10);
  if (!Number.isFinite(timestamp)) return false;
  if (Math.abs(nowSec - timestamp) > BEACON_TOKEN_TTL_SECONDS) return false;
  const expected = signDeviceTelemetryRequest(deviceUuid, timestamp, secretKey);
  return safeEqual(signatureHeader, expected);
}
