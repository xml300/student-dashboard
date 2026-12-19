"use client";
import React, { useState } from "react";
import { XMarkIcon } from "@heroicons/react/24/outline";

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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-card-background border border-border-color shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-border-color flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground">Register New Device</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Authorize hardware for classroom attendance capture.
            </p>
          </div>
          <button
            type="button"
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
            onClick={onClose}
            aria-label="Close"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Device Name
            </label>
            <input
              type="text"
              className="admin-input"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              required
              placeholder="e.g. TAB-247"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Device Type
              </label>
              <select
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
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Initial Status
              </label>
              <select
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
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Device UUID
            </label>
            <input
              type="text"
              className="admin-input font-mono"
              value={deviceUUID}
              onChange={(e) => setDeviceUUID(e.target.value)}
              required
              placeholder="Unique hardware identifier"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-4 border-t border-border-color">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary disabled:opacity-60" disabled={submitting}>
              {submitting ? "Adding..." : "Add Device"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddDeviceModal;
