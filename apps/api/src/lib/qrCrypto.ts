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
  expiresAt: string;
  rotationSeconds: number;
}

/**
 * Generates the current rotating QR token for a lecture session.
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
    expiresAt: new Date(expiresAtSec * 1000).toISOString(),
    rotationSeconds: period,
  };
}

export interface VerifyQrProofResult {
  valid: boolean;
  reason?: string;
}

/**
 * Verifies a scanned rotating QR token against the current or immediately
 * previous time window (±1 step tolerance).
 */
export function verifySessionQrProof(
  sessionId: number,
  qrSecret: string,
  proof: { qrToken?: string },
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

  return { valid: false, reason: "Missing QR token" };
}
