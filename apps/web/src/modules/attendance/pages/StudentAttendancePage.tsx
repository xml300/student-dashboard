import { useEffect, useState, useRef } from "react";
import Link from "@/components/Link";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Radio,
  Clock,
  ShieldCheck,
  QrCode,
  ClipboardList,
  MapPin,
} from "lucide-react";
import {
  AttendanceStatus,
  BEACON_DISCOVERY_SERVICE_UUID,
  BEACON_TOKEN_CHARACTERISTIC_UUID,
  type AttendanceMarkPostResponse,
  type AttendanceSummaryGetResponse,
  type CheckInMethod,
} from "@attendiq/shared";
import { api } from "@/lib/api";
import { useSlotRegistry } from "@/hooks/useSlots";
import { logger } from "@/lib/logger";
import { SectionHeader, StatusBadge } from "@/components/CivicPrimitives";
import QrCodeScanner from "@/modules/attendance/components/QrCodeScanner";

const RAW_QR_TOKEN_RE = /^\d+\.\d+\.[A-Za-z0-9_-]+$/;

function parseScannedQr(
  rawValue: string,
  expectedSessionId: number
): { token?: string; error?: string } {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { error: "Empty QR code scanned. Please try again." };
  }

  if (RAW_QR_TOKEN_RE.test(trimmed)) {
    const tokenSessionId = Number(trimmed.split(".")[0]);
    if (tokenSessionId !== expectedSessionId) {
      return {
        error: `This QR code belongs to Session #${tokenSessionId}, not Session #${expectedSessionId}.`,
      };
    }
    return { token: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    const qrParam = parsed.searchParams.get("qr")?.trim();
    if (!qrParam) {
      return {
        error: "Unrecognized QR code. Please scan the classroom attendance QR code.",
      };
    }
    const pathMatch = parsed.pathname.match(/\/attendance\/(\d+)/);
    if (pathMatch) {
      const urlSessionId = Number(pathMatch[1]);
      if (urlSessionId !== expectedSessionId) {
        return {
          error: `This QR code belongs to Session #${urlSessionId}, not Session #${expectedSessionId}.`,
        };
      }
    }
    return { token: qrParam };
  } catch {
    return {
      error: "Unrecognized QR code. Please scan the classroom attendance QR code.",
    };
  }
}

const validateDeviceAuthorization = async (imageData: string) => {
  try {
    const response = await fetch(imageData);
    const blob = await response.blob();
    const file = new File([blob], "env.png", { type: blob.type });
    if (!file) return;
    const formData = new FormData();
    formData.append("image", file);
    const data = await api.post<{ valid: boolean; uuid: string }>(
      "/device/validate",
      formData
    );
    if (data.valid) {
      return { success: true, uuid: data.uuid };
    }
    return { success: false, uuid: null };
  } catch (error) {
    logger.error("Device authorization validation failed", { err: error });
  }
};

export default function AttendancePage() {
  const navigate = useNavigate();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const sessionId = params?.sessionId as string;
  const qrFromUrl = searchParams.get("qr")?.trim() || "";

  const [deviceUUID, setDeviceUUID] = useState<string | null>(null);
  const [summary, setSummary] = useState<AttendanceSummaryGetResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const intervalRef = useRef<number | null>(null);
  const autoSubmittedQrRef = useRef(false);

  const currentRoom = summary?.room ?? null;
  const currentSession = summary?.session ?? null;
  const checkInMethod: CheckInMethod = currentSession?.checkInMethod ?? "ble";

  useEffect(() => {
    let active = true;

    if (!sessionId) {
      setLoading(false);
      setLoadError("No session ID was provided.");
      return () => {
        active = false;
      };
    }

    async function fetchAttendanceData() {
      try {
        const data = await api.get<AttendanceSummaryGetResponse>(
          `/attendance/summary?sessionId=${encodeURIComponent(sessionId)}`
        );
        if (active) {
          setSummary(data);
          setLoadError(null);
          const isClosed =
            (data.room?.status ?? "").toLowerCase() !== "open" ||
            (data.session?.status ?? "").toLowerCase() === "closed";
          if (isClosed && intervalRef.current) {
            window.clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
        }
      } catch (err) {
        logger.debug("Attendance summary poll failed", { err, sessionId });
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Could not load session details."
          );
          if (intervalRef.current) {
            window.clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchAttendanceData();
    intervalRef.current = window.setInterval(fetchAttendanceData, 5000);

    return () => {
      active = false;
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [sessionId]);

  // Only require authorized student device check when session is open and uses BLE
  useEffect(() => {
    if (
      !currentSession ||
      currentSession.status === "closed" ||
      (currentRoom?.status ?? "").toLowerCase() !== "open" ||
      currentSession.checkInMethod !== "ble"
    ) {
      return;
    }
    let active = true;

    api
      .get<{ uuid?: string; image?: string }>("/device/authorize")
      .then((json) => {
        if (json.image) {
          return validateDeviceAuthorization(json.image);
        }
        if (json.uuid) {
          return { success: true, uuid: json.uuid };
        }
        return null;
      })
      .then((obj) => {
        if (!active || !obj) return;
        if (!obj.success) {
          setFeedback({
            type: "error",
            message:
              "Your device could not be verified. Visit Authorized Device to pair it before checking in.",
          });
          return;
        }
        setDeviceUUID(obj.uuid);
      })
      .catch((err) => {
        logger.debug("Device authorization check unavailable", { err });
        if (!active) return;
        setFeedback({
          type: "error",
          message:
            "No authorized device found. Visit Authorized Device to pair your device before checking in.",
        });
      });

    return () => {
      active = false;
    };
  }, [currentSession?.checkInMethod]);

  const handleSuccess = (res: AttendanceMarkPostResponse) => {
    const isLate = res.status === AttendanceStatus.LATE;
    setFeedback({
      type: "success",
      message: isLate
        ? "Attendance marked (Late). Redirecting..."
        : "Attendance marked successfully! Redirecting...",
    });
    setTimeout(() => navigate("/dashboard"), 1200);
  };

  const handleQrCheckIn = async (qrToken: string) => {
    if (!currentSession) return;
    const token = qrToken.trim();

    if (!token) {
      setFeedback({
        type: "error",
        message: "Scan the rotating QR code displayed in class.",
      });
      return;
    }

    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await api.post<AttendanceMarkPostResponse>("/attendance/mark", {
        sessionId: currentSession.id,
        qrToken: token,
      });
      handleSuccess(res);
    } catch (error) {
      setFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Could not verify QR code.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleScannedQr = (rawValue: string) => {
    if (!currentSession) return;
    const { token, error } = parseScannedQr(rawValue, currentSession.id);
    if (error || !token) {
      setFeedback({
        type: "error",
        message: error || "Could not read QR code.",
      });
      return;
    }
    handleQrCheckIn(token);
  };

  // Auto-submit if student opened the page by scanning a rotating QR URL
  useEffect(() => {
    if (
      qrFromUrl &&
      currentSession &&
      currentSession.checkInMethod === "qr" &&
      currentSession.status === "ongoing" &&
      !autoSubmittedQrRef.current
    ) {
      autoSubmittedQrRef.current = true;
      handleQrCheckIn(qrFromUrl);
    }
  }, [qrFromUrl, currentSession?.id, currentSession?.checkInMethod, currentSession?.status]);

  const handleBleCheckIn = async () => {
    let device: BluetoothDevice | undefined;
    setFeedback(null);
    setSubmitting(true);

    try {
      if (!navigator.bluetooth) {
        setFeedback({
          type: "error",
          message: "Web Bluetooth is not supported on this browser.",
        });
        return;
      }
      const isBluetoothAvailable = await navigator.bluetooth.getAvailability();
      if (!isBluetoothAvailable) {
        setFeedback({
          type: "error",
          message: "Bluetooth is not available or is currently disabled.",
        });
        return;
      }

      const SERVICE_UUIDs = await api.post<string[]>("/attendance/rooms", {
        sessionId,
      });

      device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [BEACON_DISCOVERY_SERVICE_UUID] }],
        optionalServices: SERVICE_UUIDs,
      });

      const server = await device.gatt?.connect();
      if (!server) throw new Error("Couldn't connect to Bluetooth device.");

      let service;
      for (const uuid of SERVICE_UUIDs) {
        try {
          service = await server.getPrimaryService(uuid);
          if (service) break;
        } catch (e) {
          logger.warn("Bluetooth service not found, trying next", {
            uuid,
            err: e,
          });
        }
      }

      if (!service) throw new Error("No matching attendance beacon found.");

      const characteristic = await service.getCharacteristic(
        BEACON_TOKEN_CHARACTERISTIC_UUID
      );
      const value = await characteristic.readValue();
      const decoder = new TextDecoder("utf-8");
      const beaconToken = decoder.decode(value).trim();

      const res = await api.post<AttendanceMarkPostResponse>("/attendance/mark", {
        uuid: deviceUUID || "",
        sessionId: currentSession?.id,
        beaconToken,
        beaconUuid: service.uuid,
      });

      handleSuccess(res);
    } catch (error) {
      logger.error("Attendance capture failed", { err: error, sessionId });
      setFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "An unknown error occurred while marking attendance.",
      });
    } finally {
      if (device?.gatt?.connected) {
        device.gatt.disconnect();
      }
      setSubmitting(false);
    }
  };

  const sessionTimeLabel = currentSession?.time
    ? new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "UTC",
      }).format(new Date(currentSession.time))
    : "—";

  const { isEnabled } = useSlotRegistry();
  const hasCourses = isEnabled("courses");
  const roomOpen =
    Boolean(currentRoom) &&
    Boolean(currentSession) &&
    (currentRoom?.status ?? "").toLowerCase() === "open" &&
    (currentSession?.status ?? "").toLowerCase() !== "closed";
  const isClosed = Boolean(currentSession && currentRoom && !roomOpen);

  const methodHeader =
    checkInMethod === "qr"
      ? { icon: QrCode, label: "Rotating QR Code" }
      : checkInMethod === "manual"
        ? { icon: ClipboardList, label: "Manual Roll Call" }
        : { icon: Radio, label: "Classroom BLE Beacon" };
  const MethodIcon = methodHeader.icon;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link
          href={hasCourses ? "/courses" : "/dashboard"}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground ledger-motion mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{hasCourses ? "Back to Courses" : "Back to Dashboard"}</span>
        </Link>

        <SectionHeader
          eyebrow={`Session #${sessionId}`}
          title="Attendance Check-In"
          subtitle={
            isClosed
              ? "This attendance window is closed."
              : checkInMethod === "qr"
                ? "Scan the rotating QR code displayed in class to mark your attendance."
                : checkInMethod === "manual"
                  ? "Your lecturer is recording attendance manually for this session."
                  : "Verify your physical presence via the classroom Bluetooth Low Energy beacon."
          }
          headingLevel="h1"
          bordered
        />
      </div>

      {feedback && (
        <div
          role="alert"
          className={`flex items-start gap-2.5 rounded-[6px] border px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "border-status-present/30 bg-status-present-soft text-status-present"
              : "border-status-absent/30 bg-status-absent-soft text-status-absent"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <section className="ledger-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-border bg-surface-muted flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-[0.06em] text-muted-foreground">
            <MethodIcon className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{currentSession ? methodHeader.label : "Session Check-In"}</span>
          </div>
          {currentRoom ? (
            <StatusBadge
              status={roomOpen ? "live" : "closed"}
              label={roomOpen ? "Open" : "Closed"}
              size="sm"
            />
          ) : null}
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {currentRoom && currentSession ? (
            <>
              <div>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
                  {currentSession.sessionType.toUpperCase()} SESSION
                </p>
                <h2 className="font-display text-2xl font-medium text-foreground mt-1">
                  {currentSession.title || currentRoom.name}
                </h2>
                {currentSession.title && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {currentRoom.name}
                  </p>
                )}
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-border rounded-[6px] border border-border overflow-hidden">
                <div className="bg-surface px-4 py-3.5">
                  <dt className="font-mono-tabular text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
                    Location / Room
                  </dt>
                  <dd className="font-mono-tabular text-sm font-medium text-foreground mt-1 inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    <span>{currentSession.location || `Room #${currentRoom.id}`}</span>
                  </dd>
                </div>
                <div className="bg-surface px-4 py-3.5">
                  <dt className="font-mono-tabular text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
                    Session Time
                  </dt>
                  <dd className="font-mono-tabular text-sm text-foreground mt-1 inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    <span>{sessionTimeLabel} UTC</span>
                  </dd>
                </div>
              </dl>

              {currentSession.lateAfterMinutes != null && roomOpen && (
                <p className="text-xs text-muted-foreground">
                  On-time cutoff:{" "}
                  <span className="font-medium text-foreground">
                    {currentSession.lateAfterMinutes} min
                  </span>{" "}
                  after start (later check-ins are marked Late).
                </p>
              )}

              {isClosed ? (
                <div
                  role="status"
                  className="rounded-[6px] border border-border bg-surface-muted/60 p-5 text-center space-y-2"
                >
                  <p className="font-display text-lg font-medium text-foreground">
                    This session is closed
                  </p>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                    The check-in window for this lecture has ended. Contact your
                    lecturer if you need an attendance adjustment or excuse review.
                  </p>
                </div>
              ) : checkInMethod === "qr" ? (
                <QrCodeScanner
                  disabled={!roomOpen}
                  submitting={submitting}
                  onScan={handleScannedQr}
                />
              ) : checkInMethod === "manual" ? (
                <div className="rounded-[6px] border border-border bg-surface-muted/50 p-4 text-xs text-muted-foreground leading-relaxed">
                  Self check-in is disabled for this session. Your lecturer or
                  teaching assistant will record attendance directly in the roll.
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleBleCheckIn}
                  disabled={!roomOpen || submitting}
                  className="btn-primary w-full min-h-[48px] inline-flex items-center justify-center gap-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {submitting ? "Scanning & Verifying..." : "Mark Attendance"}
                  </span>
                </button>
              )}
            </>
          ) : loading ? (
            <div className="space-y-4">
              <div className="h-6 w-48 rounded-[4px] bg-surface-muted animate-pulse" />
              <div className="grid grid-cols-2 gap-3">
                <div className="h-16 rounded-[6px] bg-surface-muted animate-pulse" />
                <div className="h-16 rounded-[6px] bg-surface-muted animate-pulse" />
              </div>
              <div className="h-12 rounded-[6px] bg-surface-muted animate-pulse" />
            </div>
          ) : (
            <div className="rounded-[6px] border border-dashed border-border-strong bg-surface-muted/40 p-5 text-center space-y-1.5">
              <p className="font-display text-base font-medium text-foreground">
                Session details unavailable
              </p>
              <p className="text-xs text-muted-foreground">
                {loadError || "This session may have closed or does not exist."}
              </p>
            </div>
          )}

          {roomOpen && (
            <div className="flex items-start gap-2.5 text-xs text-muted-foreground pt-2 border-t border-border">
              <ShieldCheck
                className="h-4 w-4 text-status-verified shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="leading-relaxed">
                {checkInMethod === "qr"
                  ? "QR codes rotate automatically every few seconds to verify in-person classroom presence."
                  : checkInMethod === "manual"
                    ? "Manual roll call updates appear in your attendance history as soon as your lecturer saves them."
                    : "Keep Bluetooth enabled and stay inside the lecture hall while AttendIQ verifies the classroom beacon UUID."}
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
