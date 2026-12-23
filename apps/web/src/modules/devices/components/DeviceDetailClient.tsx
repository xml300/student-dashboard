import React, { useEffect, useState } from "react";
import Link from "@/components/Link";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Clipboard,
  Smartphone,
  Monitor,
  Tablet,
  SquarePen,
  Trash2,
  Power,
  Bell,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { formatLedgerDateTime } from "@/utils/format";
import { SectionHeader, StatusBadge } from "@/components/CivicPrimitives";
import type { ManagedDeviceItem } from "./DevicesManagementClient";

function getDeviceIcon(type?: string) {
  const lower = (type || "").toLowerCase();
  if (lower.includes("laptop") || lower.includes("desktop")) {
    return <Monitor className="h-5 w-5" />;
  }
  if (lower.includes("tablet")) {
    return <Tablet className="h-5 w-5" />;
  }
  return <Smartphone className="h-5 w-5" />;
}

export default function DeviceDetailClient({
  initialDevice,
}: {
  initialDevice: ManagedDeviceItem;
}) {
  const navigate = useNavigate();
  const [device, setDevice] = useState<ManagedDeviceItem>(initialDevice);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [copiedUuid, setCopiedUuid] = useState(false);
  const [editName, setEditName] = useState(device.name);
  const [editType, setEditType] = useState(device.type);
  const [editStatus, setEditStatus] = useState(device.status);

  useEffect(() => {
    if (!showEdit && !showDeleteConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowEdit(false);
        setShowDeleteConfirm(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showEdit, showDeleteConfirm]);

  const runAction = async (action: "ping" | "restart") => {
    setActionLoading(action);
    setActionMessage(null);
    try {
      const data = await api.post<{ message: string }>(
        `/admin/devices/${encodeURIComponent(device.uuid)}/actions`,
        { action }
      );
      setActionMessage({
        type: "success",
        text: data.message || `Action "${action}" dispatched.`,
      });
    } catch (err) {
      setActionMessage({
        type: "error",
        text: err instanceof Error ? err.message : `Failed to ${action} device.`,
      });
    }
    setActionLoading(null);
  };

  const handleEditSave = async () => {
    setActionLoading("edit");
    setActionMessage(null);
    try {
      const data = await api.post<{
        message: string;
        device?: {
          name?: string | null;
          type?: string | null;
          status?: string;
          updatedAt?: string | null;
        };
      }>(`/admin/devices/${encodeURIComponent(device.uuid)}/actions`, {
        action: "edit",
        data: { name: editName, type: editType, status: editStatus },
      });
      setDevice((prev) => ({
        ...prev,
        name: data.device?.name ?? editName,
        type: data.device?.type ?? editType,
        status: data.device?.status ?? editStatus,
        updatedAt: data.device?.updatedAt ?? new Date().toISOString(),
      }));
      setShowEdit(false);
      setActionMessage({
        type: "success",
        text: data.message || "Device details updated.",
      });
    } catch (err) {
      setActionMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update device.",
      });
    }
    setActionLoading(null);
  };

  const handleDelete = async () => {
    setActionLoading("delete");
    setActionMessage(null);
    try {
      await api.post(
        `/admin/devices/${encodeURIComponent(device.uuid)}/actions`,
        { action: "delete" }
      );
      setShowDeleteConfirm(false);
      navigate("/admin/devices");
    } catch (err) {
      setActionMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to delete device.",
      });
    }
    setActionLoading(null);
  };

  const handleCopyUuid = async () => {
    try {
      await navigator.clipboard.writeText(device.uuid);
      setCopiedUuid(true);
      setTimeout(() => setCopiedUuid(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const displayName = device.name || device.type;
  const showTypeRow =
    device.name.trim().toLowerCase() !== device.type.trim().toLowerCase();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/devices"
          className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-medium text-muted-foreground hover:text-primary ledger-motion mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Devices
        </Link>

        <SectionHeader
          headingLevel="h1"
          bordered
          eyebrow="Hardware Registry"
          title={displayName}
          subtitle={`${device.owner} · ${device.ownerRole}`}
        />
      </div>

      {actionMessage && (
        <div
          role="status"
          className={`rounded-[6px] border px-4 py-3 text-sm ${
            actionMessage.type === "success"
              ? "bg-status-present-soft border-status-present/25 text-status-present"
              : "bg-status-absent-soft border-status-absent/25 text-status-absent"
          }`}
        >
          {actionMessage.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-5">
          <div className="ledger-surface p-5 space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="h-11 w-11 rounded-[6px] border border-border bg-primary-soft text-primary flex items-center justify-center shrink-0">
                {getDeviceIcon(device.type)}
              </div>
              <div className="min-w-0">
                <p className="font-display text-lg font-medium text-foreground truncate">
                  {displayName}
                </p>
                {showTypeRow && (
                  <p className="font-mono-tabular text-xs text-muted-foreground mt-0.5">
                    {device.type}
                  </p>
                )}
              </div>
            </div>

            <dl className="divide-y divide-border border-t border-border text-sm">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-xs text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge status={device.status} size="sm" />
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-xs text-muted-foreground">Type</dt>
                <dd className="font-mono-tabular text-xs text-foreground">{device.type}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-xs text-muted-foreground">Owner</dt>
                <dd className="text-xs font-medium text-foreground">{device.owner}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-xs text-muted-foreground">Role</dt>
                <dd className="text-xs text-muted-foreground">{device.ownerRole}</dd>
              </div>
            </dl>
          </div>

          <div className="ledger-surface p-5 space-y-3">
            <h2 className="font-display text-base font-medium text-foreground">
              Remote Actions
            </h2>
            <div className="space-y-2">
              <button
                type="button"
                className="btn-secondary w-full min-h-[44px]"
                onClick={() => runAction("ping")}
                disabled={Boolean(actionLoading)}
              >
                <Bell className="h-4 w-4" />
                {actionLoading === "ping" ? "Pinging..." : "Ping Device"}
              </button>
              <button
                type="button"
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[6px] border border-status-late/35 bg-status-late-soft text-status-late text-sm font-medium hover:bg-status-late/15 ledger-motion cursor-pointer disabled:opacity-60"
                onClick={() => runAction("restart")}
                disabled={Boolean(actionLoading)}
              >
                <Power className="h-4 w-4" />
                {actionLoading === "restart" ? "Restarting..." : "Restart Device"}
              </button>
            </div>
          </div>

          <div className="ledger-surface p-5 space-y-3">
            <h2 className="font-display text-base font-medium text-foreground">
              Management
            </h2>
            <div className="space-y-2">
              <button
                type="button"
                className="btn-secondary w-full min-h-[44px]"
                onClick={() => {
                  setEditName(device.name);
                  setEditType(device.type);
                  setEditStatus(device.status);
                  setShowEdit(true);
                }}
                disabled={Boolean(actionLoading)}
              >
                <SquarePen className="h-4 w-4" />
                Edit Details
              </button>
              <button
                type="button"
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[6px] border border-status-absent/35 bg-status-absent-soft text-status-absent text-sm font-medium hover:bg-status-absent/15 ledger-motion cursor-pointer disabled:opacity-60"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={Boolean(actionLoading)}
              >
                <Trash2 className="h-4 w-4" />
                Delete Device
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-5">
          <div className="ledger-surface p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-medium text-foreground">
              Hardware Identity & Telemetry
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-[6px] border border-border bg-surface-muted/40 p-4 sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                    Hardware UUID
                  </div>
                  <div className="font-mono-tabular text-sm text-foreground mt-1 break-all">
                    {device.uuid}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyUuid()}
                  className="btn-secondary min-h-[40px] text-xs shrink-0 self-start sm:self-center"
                >
                  {copiedUuid ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-status-present" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Clipboard className="h-3.5 w-3.5" />
                      Copy UUID
                    </>
                  )}
                </button>
              </div>
              <div className="rounded-[6px] border border-border bg-surface-muted/40 p-4">
                <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  Authorized On
                </div>
                <div className="font-mono-tabular text-sm text-foreground mt-1">
                  {device.authorizedAt
                    ? formatLedgerDateTime(device.authorizedAt)
                    : "Not recorded"}
                </div>
              </div>
              <div className="rounded-[6px] border border-border bg-surface-muted/40 p-4">
                <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  Last Updated
                </div>
                <div className="font-mono-tabular text-sm text-foreground mt-1">
                  {device.updatedAt ? formatLedgerDateTime(device.updatedAt) : "Never"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {showEdit && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-device-title"
          className="fixed inset-0 bg-ink/50 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
          onClick={() => setShowEdit(false)}
        >
          <div
            className="w-full max-w-md rounded-[8px] bg-surface border border-border shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h3 id="edit-device-title" className="font-display text-lg font-medium text-foreground">
                Edit Device
              </h3>
              <button
                type="button"
                onClick={() => setShowEdit(false)}
                aria-label="Close"
                className="h-11 w-11 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[6px] text-muted-foreground hover:text-foreground hover:bg-surface-muted cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="edit-device-name"
                  className="block text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground mb-1.5"
                >
                  Name
                </label>
                <input
                  id="edit-device-name"
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="admin-input"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-device-type"
                  className="block text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground mb-1.5"
                >
                  Type
                </label>
                <select
                  id="edit-device-type"
                  value={editType}
                  onChange={(e) => setEditType(e.target.value)}
                  className="admin-input"
                >
                  <option value="Laptop">Laptop</option>
                  <option value="Phone">Phone</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="edit-device-status"
                  className="block text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground mb-1.5"
                >
                  Status
                </label>
                <select
                  id="edit-device-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="admin-input"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="revoked">Revoked</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  className="btn-secondary min-h-[44px]"
                  onClick={() => setShowEdit(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary min-h-[44px] disabled:opacity-60"
                  onClick={handleEditSave}
                  disabled={Boolean(actionLoading)}
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-device-title"
          className="fixed inset-0 bg-ink/50 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="w-full max-w-sm rounded-[8px] bg-surface border border-border shadow-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-device-title" className="font-display text-lg font-medium text-foreground">
              Delete Device?
            </h3>
            <p className="text-sm text-muted-foreground">
              Remove <strong className="text-foreground">{device.name}</strong> from the
              authorized registry? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                autoFocus
                className="btn-secondary min-h-[44px]"
                onClick={() => setShowDeleteConfirm(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="min-h-[44px] px-4 rounded-[6px] bg-status-absent text-primary-foreground text-sm font-medium hover:opacity-90 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                onClick={handleDelete}
                disabled={Boolean(actionLoading)}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
