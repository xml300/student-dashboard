"use client";

import React, { useMemo, useState } from "react";
import { Search, ShieldCheck } from "lucide-react";
import {
  EmptyState,
  LedgerRow,
  SectionHeader,
} from "@/components/CivicPrimitives";

export interface SerializedAuditLog {
  id: number;
  actorId: number | null;
  actorUsername: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

function getEntityClass(entityType: string): string {
  switch (entityType.toLowerCase()) {
    case "device":
      return "bg-status-verified-soft text-status-verified border-status-verified/25";
    case "attendance":
    case "user":
      return "bg-status-present-soft text-status-present border-status-present/25";
    case "course":
    case "session":
      return "bg-primary-soft text-primary border-primary/25";
    default:
      return "bg-surface-muted text-muted-foreground border-border";
  }
}

function getAccentTone(
  entityType: string
): "present" | "late" | "absent" | "verified" | "neutral" {
  switch (entityType.toLowerCase()) {
    case "device":
      return "verified";
    case "attendance":
    case "user":
      return "present";
    case "session":
      return "late";
    default:
      return "neutral";
  }
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function AuditLogsClient({
  initialLogs,
}: {
  initialLogs: SerializedAuditLog[];
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [entityFilter, setEntityFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"desc" | "asc">("desc");

  const entityTypes = useMemo(
    () => [
      "all",
      ...Array.from(
        new Set(initialLogs.map((l) => l.entityType).filter(Boolean))
      ).sort(),
    ],
    [initialLogs]
  );

  const roles = useMemo(
    () => [
      "all",
      ...Array.from(
        new Set(
          initialLogs
            .map((l) => l.actorRole)
            .filter((r): r is string => Boolean(r))
        )
      ).sort(),
    ],
    [initialLogs]
  );

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialLogs
      .filter((log) => {
        const metaStr = log.metadata ? JSON.stringify(log.metadata).toLowerCase() : "";
        const textMatch =
          !q ||
          log.action.toLowerCase().includes(q) ||
          log.entityType.toLowerCase().includes(q) ||
          (log.entityId?.toLowerCase() ?? "").includes(q) ||
          (log.actorUsername?.toLowerCase() ?? "").includes(q) ||
          (log.ipAddress?.toLowerCase() ?? "").includes(q) ||
          metaStr.includes(q);
        const entityMatch =
          entityFilter === "all" || log.entityType === entityFilter;
        const roleMatch = roleFilter === "all" || log.actorRole === roleFilter;
        return textMatch && entityMatch && roleMatch;
      })
      .sort((a, b) => {
        const ta = new Date(a.createdAt).getTime();
        const tb = new Date(b.createdAt).getTime();
        return sortBy === "desc" ? tb - ta : ta - tb;
      });
  }, [initialLogs, searchQuery, entityFilter, roleFilter, sortBy]);

  return (
    <div className="space-y-6">
      <SectionHeader
        headingLevel="h1"
        bordered
        eyebrow="Campus Admin · Immutable Audit Ledger"
        folio={`${filteredLogs.length} ${filteredLogs.length === 1 ? "ENTRY" : "ENTRIES"}`}
        title="System Audit Logs"
        subtitle="Append-only security and mutation trail capturing actors, roles, entities, structured metadata, and network origin."
      />

      {/* Controls */}
      <div className="ledger-surface p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input
            type="search"
            aria-label="Search audit logs"
            placeholder="Search action, actor, entity ID, IP, or metadata..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="admin-input pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by entity type"
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="admin-input w-auto min-w-[140px]"
          >
            {entityTypes.map((type) => (
              <option key={type} value={type}>
                {type === "all" ? "All entities" : type}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by actor role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="admin-input w-auto min-w-[130px]"
          >
            {roles.map((role) => (
              <option key={role} value={role}>
                {role === "all" ? "All roles" : role}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort order"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "desc" | "asc")}
            className="admin-input w-auto min-w-[130px]"
          >
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </div>
      </div>

      {/* Ledger */}
      {filteredLogs.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck />}
          title="No Audit Entries Found"
          description={
            initialLogs.length === 0
              ? "Mutations to courses, sessions, attendance, devices, and profiles will appear here automatically."
              : "No audit entries match your current search or filter criteria."
          }
        />
      ) : (
        <div className="ledger-surface overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-muted/40 text-[11px] font-mono-tabular uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 px-5 font-medium">Action / Entity</th>
                  <th className="py-3 px-5 font-medium">Actor</th>
                  <th className="py-3 px-5 font-medium">Metadata / Origin</th>
                  <th className="py-3 px-5 font-medium text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-surface-muted/40 ledger-motion align-top"
                  >
                    <td className="py-3 px-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-[4px] border text-[11px] font-mono-tabular uppercase leading-none ${getEntityClass(
                            log.entityType
                          )}`}
                        >
                          {log.entityType}
                        </span>
                        <code className="font-mono-tabular text-xs font-semibold text-foreground">
                          {log.action}
                        </code>
                      </div>
                      {log.entityId ? (
                        <div className="font-mono-tabular text-[11px] text-muted-foreground mt-1">
                          ID: {log.entityId}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3 px-5 whitespace-nowrap">
                      <div className="font-medium text-foreground">
                        {log.actorUsername ??
                          (log.actorId ? `User #${log.actorId}` : "System")}
                      </div>
                      {log.actorRole ? (
                        <div className="font-mono-tabular text-[11px] text-muted-foreground mt-0.5">
                          {log.actorRole}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3 px-5 max-w-md">
                      {log.metadata && Object.keys(log.metadata).length > 0 ? (
                        <pre className="max-w-md overflow-x-auto rounded-[6px] border border-border bg-surface-muted/60 px-2.5 py-1.5 text-[11px] font-mono-tabular text-muted-foreground">
                          {JSON.stringify(log.metadata)}
                        </pre>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                      {log.ipAddress ? (
                        <div className="font-mono-tabular text-[11px] text-muted-foreground mt-1">
                          IP: {log.ipAddress}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap font-mono-tabular text-xs text-muted-foreground">
                      {formatTimestamp(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Compact LedgerRow List */}
          <div className="md:hidden divide-y divide-border">
            {filteredLogs.map((log) => {
              const actorLabel =
                log.actorUsername ??
                (log.actorId ? `User #${log.actorId}` : "System");
              const subtitleParts = [
                `${actorLabel}${log.actorRole ? ` (${log.actorRole})` : ""}`,
                log.ipAddress ? `IP ${log.ipAddress}` : null,
                log.metadata && Object.keys(log.metadata).length > 0
                  ? JSON.stringify(log.metadata)
                  : null,
              ].filter(Boolean);

              return (
                <LedgerRow
                  key={log.id}
                  code={log.entityId ? `${log.entityType} #${log.entityId}` : log.entityType}
                  title={log.action}
                  subtitle={subtitleParts.join(" · ")}
                  meta={formatTimestamp(log.createdAt)}
                  accentTone={getAccentTone(log.entityType)}
                  rightSlot={
                    <span
                      className={`shrink-0 inline-flex items-center px-2 py-1 rounded-[4px] border text-[10px] font-mono-tabular uppercase leading-none ${getEntityClass(
                        log.entityType
                      )}`}
                    >
                      {log.entityType}
                    </span>
                  }
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
