import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Search, ShieldCheck } from "lucide-react";
import { EmptyState, SectionHeader } from "@/components/CivicPrimitives";
import { formatLedgerDateTime } from "@/utils/format";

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

function getAccentBarClass(entityType: string): string {
  switch (entityType.toLowerCase()) {
    case "device":
      return "bg-status-verified";
    case "attendance":
    case "user":
      return "bg-status-present";
    case "session":
      return "bg-status-late";
    default:
      return "bg-border-strong";
  }
}

function formatTimestamp(iso: string): string {
  return formatLedgerDateTime(iso);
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
  const [expandedMetadataIds, setExpandedMetadataIds] = useState<
    Record<number, boolean>
  >({});

  const toggleMetadata = (id: number) => {
    setExpandedMetadataIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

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
                {filteredLogs.map((log) => {
                  const hasMeta =
                    Boolean(log.metadata) &&
                    Object.keys(log.metadata ?? {}).length > 0;
                  const metaExpanded = Boolean(expandedMetadataIds[log.id]);
                  const compactJson = hasMeta ? JSON.stringify(log.metadata) : "";

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-surface-muted/40 ledger-motion align-top"
                    >
                      <td className="py-3 px-5">
                        <div className="flex flex-wrap items-center gap-2.5">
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
                        {hasMeta ? (
                          <div className="space-y-1">
                            <button
                              type="button"
                              aria-expanded={metaExpanded}
                              onClick={() => toggleMetadata(log.id)}
                              className="w-full text-left flex items-center gap-1.5 rounded-[6px] border border-border bg-surface-muted/60 hover:bg-surface-muted px-2.5 py-1.5 text-[11px] font-mono-tabular text-muted-foreground cursor-pointer ledger-motion"
                            >
                              {metaExpanded ? (
                                <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                              )}
                              <span className="truncate flex-1">
                                {metaExpanded ? "Hide metadata" : compactJson}
                              </span>
                            </button>
                            {metaExpanded && (
                              <pre className="rounded-[6px] border border-border bg-surface-muted/40 px-2.5 py-2 text-[11px] font-mono-tabular text-foreground whitespace-pre-wrap break-words">
                                {JSON.stringify(log.metadata, null, 2)}
                              </pre>
                            )}
                          </div>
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
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="md:hidden divide-y divide-border">
            {filteredLogs.map((log) => {
              const actorLabel =
                log.actorUsername ??
                (log.actorId ? `User #${log.actorId}` : "System");
              const hasMeta =
                Boolean(log.metadata) &&
                Object.keys(log.metadata ?? {}).length > 0;
              const metaExpanded = Boolean(expandedMetadataIds[log.id]);
              const compactJson = hasMeta ? JSON.stringify(log.metadata) : "";

              return (
                <div
                  key={log.id}
                  className="relative bg-surface pl-4 pr-3.5 py-3.5 space-y-2"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-0 bottom-0 w-[3px] ${getAccentBarClass(
                      log.entityType
                    )}`}
                  />

                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-[4px] border text-[10px] font-mono-tabular uppercase leading-none shrink-0 ${getEntityClass(
                          log.entityType
                        )}`}
                      >
                        {log.entityType}
                        {log.entityId ? ` #${log.entityId}` : ""}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
                      {formatTimestamp(log.createdAt)}
                    </span>
                  </div>

                  <p className="font-mono-tabular text-xs font-semibold text-foreground break-words">
                    {log.action}
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {actorLabel}
                    {log.actorRole ? ` (${log.actorRole})` : ""}
                    {log.ipAddress ? ` · IP ${log.ipAddress}` : ""}
                  </p>

                  {hasMeta && (
                    <div className="space-y-1">
                      <button
                        type="button"
                        aria-expanded={metaExpanded}
                        onClick={() => toggleMetadata(log.id)}
                        className="w-full text-left flex items-center gap-1.5 rounded-[6px] border border-border bg-surface-muted/60 px-2.5 py-1.5 text-[11px] font-mono-tabular text-muted-foreground cursor-pointer"
                      >
                        {metaExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span className="truncate flex-1">
                          {metaExpanded ? "Hide metadata" : compactJson}
                        </span>
                      </button>
                      {metaExpanded && (
                        <pre className="rounded-[6px] border border-border bg-surface-muted/40 px-2.5 py-2 text-[11px] font-mono-tabular text-foreground whitespace-pre-wrap break-words">
                          {JSON.stringify(log.metadata, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
