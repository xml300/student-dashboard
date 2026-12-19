"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  DevicePhoneMobileIcon,
  CheckBadgeIcon,
  ClipboardDocumentIcon,
  CheckIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import { api } from "@/lib/api";
import { logger } from "@/lib/logger";

type DeviceInfo = {
  name: string;
  id: string;
  lastActive: string;
};

export default function DeviceManagePage() {
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [authorizing, setAuthorizing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const fetchDeviceStatus = async () => {
      try {
        const data = await api.get<{ uuid: string }>("/device/authorize");
        if (data?.uuid) {
          setDeviceInfo({
            name: "Authorized Device",
            id: data.uuid,
            lastActive: new Date().toLocaleString(),
          });
        }
      } catch (error) {
        logger.error("Failed to fetch device status", { err: error });
      } finally {
        setLoading(false);
      }
    };

    fetchDeviceStatus();
  }, []);

  const handleAuthorizeDevice = async () => {
    setAuthorizing(true);
    setStatusMessage(null);
    try {
      const data = await api.get<{ uuid: string; image?: string }>(
        "/device/authorize"
      );
      if (data?.uuid) {
        setDeviceInfo({
          name: "Authorized Device",
          id: data.uuid,
          lastActive: new Date().toLocaleString(),
        });
        setStatusMessage({
          type: "success",
          text: "Device authorized and ready for attendance verification.",
        });
      } else {
        throw new Error("Failed to authorize device");
      }
    } catch (error) {
      logger.error("Device authorization failed", { err: error });
      setStatusMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Device authorization failed.",
      });
    } finally {
      setAuthorizing(false);
    }
  };

  const handleCopyId = async () => {
    if (!deviceInfo?.id) return;
    try {
      await navigator.clipboard.writeText(deviceInfo.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard failures
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors mb-3"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>Back to Dashboard</span>
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Authorized Device
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage the device paired with your student account for classroom
          attendance check-in.
        </p>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            statusMessage.type === "success"
              ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
              : "border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <div className="admin-card p-6 sm:p-8">
        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-surface-subtle" />
              <div className="space-y-2 flex-1">
                <div className="h-5 w-40 rounded bg-surface-subtle" />
                <div className="h-3.5 w-52 rounded bg-surface-subtle" />
              </div>
            </div>
            <div className="h-16 w-full rounded-xl bg-surface-subtle" />
          </div>
        ) : deviceInfo ? (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-primary-accent/10 border border-primary-accent/20 text-primary-accent flex items-center justify-center shrink-0">
                  <DevicePhoneMobileIcon className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {deviceInfo.name}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Last active: {deviceInfo.lastActive}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Verified
              </span>
            </div>

            <div className="rounded-xl bg-surface-subtle border border-border-color p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Device UUID
                </p>
                <p className="text-xs font-mono text-foreground break-all">
                  {deviceInfo.id}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyId}
                className="btn-secondary px-2.5 py-2 inline-flex items-center gap-1.5 text-xs shrink-0"
                title="Copy device UUID"
              >
                {copied ? (
                  <>
                    <CheckIcon className="h-4 w-4 text-emerald-500" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <ClipboardDocumentIcon className="h-4 w-4" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-start gap-2.5 text-xs text-muted-foreground bg-surface-subtle/50 rounded-xl p-3.5 border border-border-color/60">
              <ShieldCheckIcon className="h-4.5 w-4.5 text-primary-accent shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                This device is cryptographically bound to your student session
                for classroom attendance verification.
              </p>
            </div>
          </div>
        ) : (
          <div className="text-center space-y-5 py-4">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-surface-subtle border border-border-color text-muted-foreground flex items-center justify-center">
              <DevicePhoneMobileIcon className="h-7 w-7" />
            </div>
            <div className="space-y-1.5 max-w-sm mx-auto">
              <h2 className="font-display text-lg font-bold text-foreground">
                No device authorized
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Authorize this device so AttendIQ can verify your presence
                during live lecture sessions.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAuthorizeDevice}
              disabled={authorizing}
              className="btn-primary w-full py-2.5 inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <CheckBadgeIcon className="h-5 w-5" />
              <span>{authorizing ? "Authorizing..." : "Authorize Device"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
