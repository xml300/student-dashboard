import type { Router } from "express";
import type { AppModuleKey } from "@attendiq/shared";

export interface RouteMount {
  path: string;
  router: Router;
  /** When true on admin mounts, adds `requireAdmin` on top of `requireStaffOrAdmin`. */
  adminOnly?: boolean;
}

export interface ApiModuleManifest {
  id: AppModuleKey;
  /** Mounted under /api/v1/<path> */
  v1?: RouteMount[];
  /** Mounted under /api/v1/me/<path> (behind requireStudent) */
  me?: RouteMount[];
  /** Mounted under /api/v1/admin/<path> BEFORE requireStaffOrAdmin (e.g. hardware telemetry) */
  adminPublic?: RouteMount[];
  /** Mounted under /api/v1/admin/<path> AFTER requireStaffOrAdmin */
  admin?: RouteMount[];
}
