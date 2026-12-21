"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Clipboard,
  Laptop,
  Radio,
  ShieldCheck,
  ShieldOff,
  Smartphone,
} from "lucide-react";
import {
  EmptyState,
  SectionHeader,
  StatusBadge,
} from "@/components/CivicPrimitives";
import { api } from "@/lib/api";
import type {
  DeviceAuthorizeDeleteResponse,
  DeviceAuthorizePostResponse,
} from "@/types/api";

export interface StudentDeviceData {
  id: number;
  uuid: string;
  type: string;
  status: string;
  authorizedAtLabel: string;
  updatedAtLabel: string;
}

interface DeviceClientProps {
  initialDevice: StudentDeviceData | null;
}

export default function DeviceClient({ initialDevice }: DeviceClientProps) {
  const router = useRouter();
  const [device, setDevice] = useState<StudentDeviceData | null>(initialDevice);
  const [authorizing, setAuthorizing] = useState(false);
  const [deauthorizing, setDeauthorizing] = useState(false);
  const [confirmDeauthorize, setConfirmDeauthorize] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleAuthorizeDevice = async () => {
    setAuthorizing(true);
    setStatusMessage(null);
    try {
      const data = await api.post<DeviceAuthorizePostResponse>("/device/authorize");
      if (data?.uuid) {
        const timestamp = data.authorizedAt ? new Date(data.authorizedAt) : new Date();
        const nowLabel = new Intl.DateTimeFormat("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "UTC",
        }).format(timestamp);

        setDevice({
          id: 0,
          uuid: data.uuid,
          type: data.type || "Authorized Device",
          status: data.status || "active",
          authorizedAtLabel: `${nowLabel} UTC`,
          updatedAtLabel: `${nowLabel} UTC`,
        });
        setStatusMessage({
          type: "success",
          text: `${data.type || "Device"} authorized and ready for classroom attendance verification.`,
        });
        router.refresh();
      } else {
        throw new Error("Unable to authorize this device right now.");
      }
    } catch (error) {
      setStatusMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Device authorization failed. Please try again later.",
      });
    } finally {
      setAuthorizing(false);
    }
  };

  const handleDeauthorizeDevice = async () => {
    setDeauthorizing(true);
    setStatusMessage(null);
    try {
      await api.delete<DeviceAuthorizeDeleteResponse>("/device/authorize");
      setDevice(null);
      setConfirmDeauthorize(false);
      setStatusMessage({
        type: "success",
        text: "Device deauthorized. You can authorize a new device at any time.",
      });
      router.refresh();
    } catch (error) {
      setStatusMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Failed to deauthorize device. Please try again.",
      });
    } finally {
      setDeauthorizing(false);
    }
  };

  const handleCopyId = async () => {
    if (!device?.uuid) return;
    try {
      await navigator.clipboard.writeText(device.uuid);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const DeviceIcon =
    device?.type?.toLowerCase() === "laptop" ? Laptop : Smartphone;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground ledger-motion mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Dashboard</span>
        </Link>

        <SectionHeader
          eyebrow="Verification"
          title="Authorized Device"
          subtitle="Manage the single hardware device bound to your student account for classroom Bluetooth check-ins."
          headingLevel="h1"
          bordered
        />
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`rounded-[6px] border px-4 py-3 text-sm font-medium ${
            statusMessage.type === "success"
              ? "border-status-present/30 bg-status-present-soft text-status-present"
              : "border-status-absent/30 bg-status-absent-soft text-status-absent"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Primary Device Ledger Card */}
      <section className="ledger-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-border bg-surface-muted flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-medium text-foreground">
            Hardware Binding
          </h2>
          <StatusBadge
            status={device ? device.status : "pending"}
            label={device ? undefined : "Not Paired"}
            size="sm"
          />
        </div>

        <div className="p-5 sm:p-6">
          {device ? (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-12 w-12 rounded-[6px] border border-primary/20 bg-primary-soft text-primary flex items-center justify-center shrink-0">
                    <DeviceIcon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-xl font-medium text-foreground truncate">
                      {device.type || "Authorized Device"}
                    </p>
                    <p className="font-mono-tabular text-xs text-muted-foreground mt-0.5">
                      Last verified {device.updatedAtLabel}
                    </p>
                  </div>
                </div>
                <StatusBadge status="verified" label="BLE Ready" size="sm" />
              </div>

              <div className="rounded-[6px] border border-border bg-surface-muted p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.06em] text-muted-foreground mb-1">
                    Cryptographic Device UUID
                  </p>
                  <p className="font-mono-tabular text-xs sm:text-sm text-foreground break-all">
                    {device.uuid}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 text-xs shrink-0"
                >
                  {copied ? (
                    <>
                      <Check
                        className="h-4 w-4 text-status-present"
                        aria-hidden="true"
                      />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Clipboard className="h-4 w-4" aria-hidden="true" />
                      <span>Copy UUID</span>
                    </>
                  )}
                </button>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-border rounded-[6px] border border-border overflow-hidden text-sm">
                <div className="bg-surface px-4 py-3">
                  <dt className="font-mono-tabular text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
                    Authorized On
                  </dt>
                  <dd className="font-mono-tabular text-xs text-foreground mt-1">
                    {device.authorizedAtLabel}
                  </dd>
                </div>
                <div className="bg-surface px-4 py-3">
                  <dt className="font-mono-tabular text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
                    Verification Mode
                  </dt>
                  <dd className="text-xs font-medium text-foreground mt-1">
                    Single-device BLE proximity
                  </dd>
                </div>
              </dl>

              <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  Switching phones or laptops? Deauthorize this device to pair a
                  different one.
                </p>
                {confirmDeauthorize ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDeauthorize(false)}
                      disabled={deauthorizing}
                      className="btn-secondary min-h-[40px] text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleDeauthorizeDevice}
                      disabled={deauthorizing}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[6px] border border-status-absent/40 bg-status-absent px-3.5 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed ledger-motion cursor-pointer"
                    >
                      <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {deauthorizing ? "Deauthorizing..." : "Confirm Deauthorize"}
                      </span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeauthorize(true)}
                    className="btn-secondary inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 text-xs border-status-absent/30 text-status-absent hover:bg-status-absent-soft shrink-0"
                  >
                    <ShieldOff className="h-4 w-4" aria-hidden="true" />
                    <span>Deauthorize Device</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <EmptyState
              icon={<Smartphone className="h-5 w-5" />}
              title="No device authorized"
              description="Pair your phone or laptop so AttendIQ can verify your physical presence during live lecture sessions."
              action={
                <button
                  type="button"
                  onClick={handleAuthorizeDevice}
                  disabled={authorizing}
                  className="btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {authorizing ? "Authorizing..." : "Authorize This Device"}
                  </span>
                </button>
              }
            />
          )}
        </div>
      </section>

      {/* Verification Standards Ledger */}
      <section className="ledger-surface p-5 space-y-3">
        <h2 className="font-display text-lg font-medium text-foreground">
          Verification Policy
        </h2>
        <ul className="divide-y divide-border text-sm">
          <li className="py-3 first:pt-1 flex items-start gap-3">
            <ShieldCheck
              className="h-4 w-4 text-status-verified shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium text-foreground">
                One active device per student
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Each student account binds to one primary device UUID to protect
                attendance integrity.
              </p>
            </div>
          </li>
          <li className="py-3 last:pb-1 flex items-start gap-3">
            <Radio
              className="h-4 w-4 text-status-present shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium text-foreground">
                Bluetooth Low Energy check-in
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                During live lectures, enable Bluetooth in a supported browser
                to detect the classroom beacon and record attendance.
              </p>
            </div>
          </li>
        </ul>
      </section>
    </div>
  );
}
