import crypto from "node:crypto";

export const DEFAULT_QR_ROTATION_SECONDS = 30;

function hmacSha256(value: string, secret: string): Buffer {
  return crypto.createHmac("sha256", secret).update(value, "utf8").digest();
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Generates a 6-digit numeric PIN for a specific session and time step
 * using HMAC-SHA256 dynamic truncation (RFC 4226 / TOTP style).
 */
function deriveSixDigitPin(sessionId: number, step: number, secret: string): string {
  const digest = hmacSha256(`pin:${sessionId}:${step}`, secret);
  const offset = digest[digest.length - 1] & 0x0f;
  const code =
    (((digest[offset] & 0x7f) << 24) |
      ((digest[offset + 1] & 0xff) << 16) |
      ((digest[offset + 2] & 0xff) << 8) |
      (digest[offset + 3] & 0xff)) %
    1_000_000;
  return String(code).padStart(6, "0");
}

function deriveSignedToken(sessionId: number, step: number, secret: string): string {
  const unsigned = `${sessionId}.${step}`;
  const sig = hmacSha256(`qr:${unsigned}`, secret).toString("base64url");
  return `${unsigned}.${sig}`;
}

export function generateQrSecret(): string {
  return crypto.randomBytes(32).toString("hex");
}

export interface SessionQrPayload {
  sessionId: number;
  qrPayload: string;
  pin: string;
  expiresAt: string;
  rotationSeconds: number;
}

/**
 * Generates the current rotating QR token and matching 6-digit fallback PIN
 * for a lecture session.
 */
export function generateSessionQrPayload(
  sessionId: number,
  qrSecret: string,
  rotationSeconds: number = DEFAULT_QR_ROTATION_SECONDS,
  nowMs: number = Date.now()
): SessionQrPayload {
  const period = Math.max(10, Math.min(300, Math.round(rotationSeconds)));
  const nowSec = Math.floor(nowMs / 1000);
  const step = Math.floor(nowSec / period);
  const expiresAtSec = (step + 1) * period;

  return {
    sessionId,
    qrPayload: deriveSignedToken(sessionId, step, qrSecret),
    pin: deriveSixDigitPin(sessionId, step, qrSecret),
    expiresAt: new Date(expiresAtSec * 1000).toISOString(),
    rotationSeconds: period,
  };
}

export interface VerifyQrProofResult {
  valid: boolean;
  reason?: string;
}

/**
 * Verifies either a scanned rotating QR token or a typed 6-digit PIN
 * against the current or immediately previous time window (±1 step tolerance).
 */
export function verifySessionQrProof(
  sessionId: number,
  qrSecret: string,
  proof: { qrToken?: string; pin?: string },
  rotationSeconds: number = DEFAULT_QR_ROTATION_SECONDS,
  nowMs: number = Date.now()
): VerifyQrProofResult {
  const period = Math.max(10, Math.min(300, Math.round(rotationSeconds)));
  const currentStep = Math.floor(Math.floor(nowMs / 1000) / period);
  const candidateSteps = [currentStep, currentStep - 1];

  const qrToken = proof.qrToken?.trim();
  if (qrToken) {
    for (const step of candidateSteps) {
      const expected = deriveSignedToken(sessionId, step, qrSecret);
      if (safeEqual(qrToken, expected)) {
        return { valid: true };
      }
    }
    return { valid: false, reason: "Invalid or expired QR code" };
  }

  const pin = proof.pin?.trim();
  if (pin) {
    for (const step of candidateSteps) {
      const expectedPin = deriveSixDigitPin(sessionId, step, qrSecret);
      if (safeEqual(pin, expectedPin)) {
        return { valid: true };
      }
    }
    return { valid: false, reason: "Invalid or expired check-in PIN" };
  }

  return { valid: false, reason: "Missing QR token or 6-digit PIN" };
}
