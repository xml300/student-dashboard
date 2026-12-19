"use client";
import React, { JSX, useEffect, useState } from "react";
import {
  DevicePhoneMobileIcon,
  ArrowLeftIcon,
  PencilSquareIcon,
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  TrashIcon,
  PowerIcon,
  BellIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Device } from "@/types/data";
import { api } from "@/lib/api";

const DeviceDetailsPage = () => {
  const { deviceId } = useParams();
  const [device, setDevice] = useState<Device | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState("");
  const [editModel, setEditModel] = useState("");

  useEffect(() => {
    if (!deviceId) return;
    setLoading(true);
    setError(null);
    api
      .get<Device>(`/admin/devices/${deviceId}`)
      .then((data) => {
        setDevice(data);
        setLoading(false);
      })
      .catch((err) => {
        setError("Failed to fetch device details: " + err.message);
        setLoading(false);
      });
  }, [deviceId]);

  const handlePing = async () => {
    setActionLoading("ping");
    setActionMessage(null);
    try {
      const data = await api.post<{ message: string }>(`/admin/devices/${deviceId}/actions`, {
        action: "ping",
      });
      setActionMessage(data.message);
    } catch (err) {
      if (err instanceof Error) {
        setActionMessage(err.message || "Failed to ping device.");
      }
    }
    setActionLoading(null);
  };

  const handleRestart = async () => {
    setActionLoading("restart");
    setActionMessage(null);
    try {
      const data = await api.post<{ message: string }>(`/admin/devices/${deviceId}/actions`, {
        action: "restart",
      });
      setActionMessage(data.message);
    } catch (err) {
      if (err instanceof Error) {
        setActionMessage(err.message || "Failed to restart device.");
      }
    }
    setActionLoading(null);
  };

  const handleEdit = () => {
    if (!device) return;
    setEditName(device.name);
    setEditType(device.type);
    setEditModel(device.model);
    setShowEdit(true);
  };

  const handleEditSave = async () => {
    setActionLoading("edit");
    setActionMessage(null);
    try {
      const data = await api.post<{ message: string }>(`/admin/devices/${deviceId}/actions`, {
        action: "edit",
        data: { name: editName, type: editType, model: editModel },
      });
      setDevice((prev) =>
        prev ? { ...prev, name: editName, type: editType, model: editModel } : prev
      );
      setShowEdit(false);
      setActionMessage(data.message);
    } catch (err) {
      if (err instanceof Error) {
        setActionMessage(err.message || "Failed to update device.");
      }
    }
    setActionLoading(null);
  };

  const handleDelete = async () => {
    setActionLoading("delete");
    setActionMessage(null);
    try {
      const data = await api.post<{ message: string }>(`/admin/devices/${deviceId}/actions`, {
        action: "delete",
      });
      setDevice(null);
      setShowDeleteConfirm(false);
      setActionMessage(data.message);
    } catch (err) {
      if (err instanceof Error) {
        setActionMessage(err.message || "Failed to delete device.");
      }
    }
    setActionLoading(null);
  };

  if (loading) {
    return (
      <div className="admin-card p-12 flex flex-col items-center justify-center gap-3">
        <div className="h-6 w-6 rounded-full border-2 border-primary-accent border-t-transparent animate-spin" />
        <p className="text-sm text-muted-foreground">Loading device telemetry...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-card p-6 border-red-500/30 bg-red-500/5 text-red-600 dark:text-red-400 text-sm">
        {error}
      </div>
    );
  }

  if (!device) {
    return (
      <div className="admin-card p-10 text-center space-y-3">
        <p className="text-sm font-medium text-foreground">No device found.</p>
        <Link href="/admin/devices" className="text-xs font-semibold text-primary-accent hover:underline">
          Return to Devices
        </Link>
      </div>
    );
  }

  const renderStatusBadge = (status: Device["status"]) => {
    const styles: { [key: string]: string } = {
      active: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
      inactive: "bg-surface-subtle text-muted-foreground",
      maintenance: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
    };
    const icons: { [key: string]: JSX.Element } = {
      active: <CheckCircleIcon className="h-3.5 w-3.5" />,
      inactive: <XCircleIcon className="h-3.5 w-3.5" />,
      maintenance: <ExclamationTriangleIcon className="h-3.5 w-3.5" />,
    };
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full ${
          styles[status] || "bg-surface-subtle text-muted-foreground"
        }`}
      >
        {icons[status]}
        <span className="capitalize">{status}</span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/devices"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary-accent transition-colors"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          Back to Devices
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-4 space-y-5">
          <div className="admin-card p-5">
            <div className="flex items-start gap-3.5 mb-5">
              <div className="h-11 w-11 rounded-xl bg-primary-accent/10 text-primary-accent flex items-center justify-center shrink-0">
                <DevicePhoneMobileIcon className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-foreground truncate">{device.name}</h1>
                <p className="text-xs font-mono text-muted-foreground mt-0.5">
                  DEV_{device.id} · {device.model}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-border-color text-sm">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground text-xs">Status</span>
                {renderStatusBadge(device.status)}
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground text-xs">Type</span>
                <span className="text-xs font-medium text-foreground">{device.type}</span>
              </div>
              {device.owner && (
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground text-xs">Owner</span>
                  <span className="text-xs font-medium text-foreground">{device.owner}</span>
                </div>
              )}
            </div>
          </div>

          <div className="admin-card p-5">
            <h2 className="text-sm font-semibold text-foreground mb-3.5">Remote Actions</h2>
            <div className="space-y-2.5">
              <button
                type="button"
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-accent/10 border border-primary-accent/25 text-primary-accent rounded-lg hover:bg-primary-accent/15 transition-colors text-xs font-semibold disabled:opacity-60 cursor-pointer"
                onClick={handlePing}
                disabled={!!actionLoading}
              >
                <BellIcon className="h-4 w-4" />
                {actionLoading === "ping" ? "Pinging..." : "Ping Device"}
              </button>
              <button
                type="button"
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-400 rounded-lg hover:bg-amber-500/15 transition-colors text-xs font-semibold disabled:opacity-60 cursor-pointer"
                onClick={handleRestart}
                disabled={!!actionLoading}
              >
                <PowerIcon className="h-4 w-4" />
                {actionLoading === "restart" ? "Restarting..." : "Restart Device"}
              </button>
              {actionMessage && (
                <div className="rounded-lg bg-surface-subtle border border-border-color px-3 py-2 text-xs text-foreground mt-2">
                  {actionMessage}
                </div>
              )}
            </div>
          </div>

          <div className="admin-card p-5">
            <h2 className="text-sm font-semibold text-foreground mb-3.5">Management</h2>
            <div className="space-y-2.5">
              <button
                type="button"
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-surface-subtle border border-border-color text-foreground rounded-lg hover:bg-border-color/60 transition-colors text-xs font-semibold cursor-pointer"
                onClick={handleEdit}
                disabled={!!actionLoading}
              >
                <PencilSquareIcon className="h-4 w-4" />
                Edit Details
              </button>
              <button
                type="button"
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-500/15 transition-colors text-xs font-semibold cursor-pointer"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={!!actionLoading}
              >
                <TrashIcon className="h-4 w-4" />
                Delete Device
              </button>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-8 space-y-5">
          <div className="admin-card p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4">Sync & Usage</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-surface-subtle border border-border-color">
                <div className="text-xs text-muted-foreground">Last Used</div>
                <div className="font-mono text-sm font-medium text-foreground mt-1">
                  {device.lastUsed || "Never"}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-surface-subtle border border-border-color">
                <div className="text-xs text-muted-foreground">Last Sync</div>
                <div className="font-mono text-sm font-medium text-foreground mt-1">
                  {device.lastSync || "Never"}
                </div>
              </div>
            </div>
          </div>

          {device.assignedCourses && device.assignedCourses.length > 0 && (
            <div className="admin-card p-5">
              <h2 className="text-sm font-semibold text-foreground mb-3.5">Assigned Courses</h2>
              <ul className="divide-y divide-border-color">
                {device.assignedCourses.map((course) => (
                  <li key={course} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">{course}</span>
                    <Link
                      href={`/admin/courses/${course.split("-")[0]}`}
                      className="text-xs font-semibold text-primary-accent hover:underline"
                    >
                      View Course
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="admin-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border-color">
              <h2 className="text-sm font-semibold text-foreground">Recent Event Log</h2>
            </div>
            <div className="divide-y divide-border-color">
              {device.recentActivity && device.recentActivity.length > 0 ? (
                device.recentActivity.map((activity, index) => (
                  <div key={index} className="px-5 py-3.5 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5">
                        {activity.status === "success" ? (
                          <CheckCircleIcon className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <XCircleIcon className="h-4 w-4 text-red-500" />
                        )}
                      </div>
                      <p className="text-sm font-medium text-foreground">{activity.event}</p>
                    </div>
                    <span className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {activity.timestamp ? new Date(activity.timestamp).toLocaleString() : ""}
                    </span>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  No recent events logged for this device.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {showEdit && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
          onClick={() => setShowEdit(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-card-background border border-border-color shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-border-color flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground">Edit Device</h3>
              <button
                type="button"
                onClick={() => setShowEdit(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-subtle cursor-pointer"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">Name</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="admin-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">Type</label>
                <input
                  value={editType}
                  onChange={(e) => setEditType(e.target.value)}
                  className="admin-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground mb-1.5">Model</label>
                <input
                  value={editModel}
                  onChange={(e) => setEditModel(e.target.value)}
                  className="admin-input"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-4 border-t border-border-color">
                <button type="button" className="btn-secondary" onClick={() => setShowEdit(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary disabled:opacity-60"
                  onClick={handleEditSave}
                  disabled={!!actionLoading}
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
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-card-background border border-border-color shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-foreground">Delete Device?</h3>
            <p className="text-sm text-muted-foreground">
              Are you sure you want to remove <strong className="text-foreground">{device.name}</strong>?
              This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowDeleteConfirm(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-60"
                onClick={handleDelete}
                disabled={!!actionLoading}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeviceDetailsPage;
