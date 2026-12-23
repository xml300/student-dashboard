import path from "node:path";
import { LocalDiskStorageAdapter } from "./local.adapter";
import type { FileStorageAdapter } from "./storage.interface";

export type {
  FileStorageAdapter,
  StorageReadStreamResult,
  StoredObjectMetadata,
  StoredObjectResult,
} from "./storage.interface";
export { LocalDiskStorageAdapter } from "./local.adapter";

export function createStorageAdapter(): FileStorageAdapter {
  const driver = (process.env.STORAGE_DRIVER || "local").trim().toLowerCase();
  if (driver === "local") {
    const localDir =
      process.env.STORAGE_LOCAL_DIR ||
      path.resolve(process.cwd(), "uploads");
    return new LocalDiskStorageAdapter(localDir);
  }

  throw new Error(
    `Unsupported STORAGE_DRIVER "${driver}". Register an adapter in apps/api/src/lib/storage/index.ts.`
  );
}

export const fileStorage: FileStorageAdapter = createStorageAdapter();
