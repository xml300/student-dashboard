"use client";
import React, { useEffect, useState } from "react";
import { X, AlertCircle } from "lucide-react";

interface AddDeviceModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (device: {
    deviceName: string;
    deviceType: string;
    deviceUUID: string;
    status: string;
  }) => Promise<void>;
}

const AddDeviceModal: React.FC<AddDeviceModalProps> = ({ open, onClose, onAdd }) => {
  const [deviceName, setDeviceName] = useState("");
  const [deviceType, setDeviceType] = useState("Tablet");
  const [deviceUUID, setDeviceUUID] = useState("");
  const [status, setStatus] = useState("active");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceName.trim() || !deviceUUID.trim()) {
      setError("Device name and UUID are required.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await onAdd({ deviceName, deviceType, deviceUUID, status });
      setDeviceName("");
      setDeviceUUID("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to register device.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-device-modal-title"
    >
      <div
        className="w-full max-w-md rounded-[8px] bg-surface border border-border shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-border bg-surface-muted/50 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="add-device-modal-title"
              className="font-display text-lg font-medium tracking-tight text-foreground"
            >
              Register Authorized Device
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Authorize hardware for classroom attendance verification.
            </p>
          </div>
          <button
            type="button"
            className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[6px] text-muted-foreground hover:text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ledger-motion cursor-pointer -mr-2 -mt-1"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label
              htmlFor="add-device-name"
              className="block text-xs font-medium uppercase tracking-[0.04em] text-muted-foreground mb-1.5"
            >
              Device Name
            </label>
            <input
              id="add-device-name"
              type="text"
              className="admin-input"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              required
              placeholder="e.g. HALL-A-TAB-01"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="add-device-type"
                className="block text-xs font-medium uppercase tracking-[0.04em] text-muted-foreground mb-1.5"
              >
                Device Type
              </label>
              <select
                id="add-device-type"
                className="admin-input"
                value={deviceType}
                onChange={(e) => setDeviceType(e.target.value)}
              >
                <option value="Tablet">Tablet</option>
                <option value="Laptop">Laptop</option>
                <option value="Phone">Phone</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="add-device-status"
                className="block text-xs font-medium uppercase tracking-[0.04em] text-muted-foreground mb-1.5"
              >
                Initial Status
              </label>
              <select
                id="add-device-status"
                className="admin-input"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="add-device-uuid"
              className="block text-xs font-medium uppercase tracking-[0.04em] text-muted-foreground mb-1.5"
            >
              Device UUID
            </label>
            <input
              id="add-device-uuid"
              type="text"
              className="admin-input font-mono-tabular"
              value={deviceUUID}
              onChange={(e) => setDeviceUUID(e.target.value)}
              required
              placeholder="Unique hardware identifier"
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[6px] bg-status-absent-soft border border-status-absent/25 px-3 py-2.5 text-xs text-status-absent"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-4 border-t border-border">
            <button
              type="button"
              className="btn-secondary min-h-[44px] w-full sm:w-auto"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary min-h-[44px] w-full sm:w-auto disabled:opacity-55"
              disabled={submitting}
            >
              {submitting ? "Registering..." : "Add Device"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddDeviceModal;
