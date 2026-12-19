"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  CheckCircleIcon,
  ExclamationCircleIcon,
  ArrowLeftIcon,
  SignalIcon,
  ClockIcon,
} from "@heroicons/react/24/outline";
import { api } from "@/lib/api";
import { logger } from "@/lib/logger";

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
  const router = useRouter();
  const params = useParams();
  const sessionId = params?.sessionId as string;
  const [deviceUUID, setDeviceUUID] = useState<string | null>(null);
  const [currentRoom, setCurrentRoom] = useState<{
    id: string;
    name: string;
    status: string;
  } | null>(null);
  const [currentSession, setCurrentSession] = useState<{
    id: string;
    name: string;
    time: string;
    status: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    async function fetchAttendanceData() {
      if (!sessionId) return;
      try {
        const data = await api.get<{
          room: { id: string; name: string; status: string };
          session: { id: string; name: string; time: string; status: string };
        }>(`/attendance/summary?sessionId=${sessionId}`);
        setCurrentRoom(data.room);
        setCurrentSession(data.session);
      } catch (err) {
        logger.debug("Attendance summary poll failed", { err, sessionId });
      }
    }
    fetchAttendanceData();
    intervalRef.current = window.setInterval(fetchAttendanceData, 5000);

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
        if (obj) {
          const { success, uuid } = obj;
          if (!success) {
            router.push("/dashboard");
          }
          setDeviceUUID(uuid);
        }
      })
      .catch((err) => {
        logger.error("Device authorization check failed", { err });
      });

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
      }
    };
  }, [sessionId, router]);

  const handleTakeAttendance = async () => {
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

      const CHARACTERISTIC_UUID = "bfc0c92f-317d-4ba9-976b-cc11ce77b4ca";
      logger.debug("Scanning Bluetooth service UUIDs", {
        serviceUuids: SERVICE_UUIDs,
      });

      device = await navigator.bluetooth.requestDevice({
        filters: [{ services: ["5ef2c791-2ed1-4222-80b1-575224a17970"] }],
        optionalServices: SERVICE_UUIDs,
      });

      const server = await device.gatt?.connect();
      if (!server) throw new Error("Couldn't connect to Bluetooth device.");

      let service;
      for (const uuid of SERVICE_UUIDs) {
        try {
          service = await server.getPrimaryService(uuid);
          logger.debug("Matched Bluetooth primary service", { uuid });
          if (service) break;
        } catch (e) {
          logger.warn("Bluetooth service not found, trying next", {
            uuid,
            err: e,
          });
        }
      }

      if (!service) throw new Error("No matching attendance beacon found.");

      const characteristic =
        await service.getCharacteristic(CHARACTERISTIC_UUID);
      const value = await characteristic.readValue();
      const decoder = new TextDecoder("utf-8");
      decoder.decode(value);

      await api.post("/attendance/mark", {
        uuid: deviceUUID,
        sessionId: currentSession?.id,
      });

      setFeedback({
        type: "success",
        message: "Attendance marked successfully! Redirecting...",
      });
      setTimeout(() => router.push("/dashboard"), 1200);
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

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div>
        <Link
          href="/courses"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors mb-3"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>Back to Courses</span>
        </Link>
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary-accent/10 border border-primary-accent/20 text-primary-accent flex items-center justify-center shrink-0">
            <SignalIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Attendance Check-In
            </h1>
            <p className="text-sm text-muted-foreground">
              Verify your presence via the classroom Bluetooth beacon.
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
              : "border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircleIcon className="h-5 w-5 shrink-0 mt-0.5" />
          ) : (
            <ExclamationCircleIcon className="h-5 w-5 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Room & Session Details */}
      <div className="admin-card p-6 space-y-6">
        {currentRoom && currentSession ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Course Session
                </p>
                <h2 className="font-display text-xl font-bold text-foreground mt-1">
                  {currentRoom.name}
                </h2>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border shrink-0 ${
                  currentRoom.status === "open"
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                    : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    currentRoom.status === "open"
                      ? "bg-emerald-500 animate-pulse"
                      : "bg-red-500"
                  }`}
                />
                {currentRoom.status.toUpperCase()}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-surface-subtle border border-border-color p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Room ID
                </p>
                <p className="text-sm font-mono font-semibold text-foreground mt-1">
                  #{currentRoom.id}
                </p>
              </div>
              <div className="rounded-xl bg-surface-subtle border border-border-color p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Session Time
                </p>
                <p className="text-sm font-medium text-foreground mt-1 inline-flex items-center gap-1.5">
                  <ClockIcon className="h-4 w-4 text-muted-foreground" />
                  <span>
                    {new Date(currentSession.time).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-4 animate-pulse">
            <div className="h-6 w-48 rounded bg-surface-subtle" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-16 rounded-xl bg-surface-subtle" />
              <div className="h-16 rounded-xl bg-surface-subtle" />
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleTakeAttendance}
          disabled={!currentRoom || !currentSession || submitting}
          className="btn-primary w-full py-3 inline-flex items-center justify-center gap-2 text-base disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <>
              <svg
                className="h-5 w-5 animate-spin"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                />
              </svg>
              <span>Scanning &amp; Verifying...</span>
            </>
          ) : (
            <>
              <CheckCircleIcon className="h-5 w-5" />
              <span>Mark Attendance</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
