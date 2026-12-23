import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type {
  FileStorageAdapter,
  StorageReadStreamResult,
  StoredObjectMetadata,
  StoredObjectResult,
} from "./storage.interface";

export class LocalDiskStorageAdapter implements FileStorageAdapter {
  readonly driver = "local";
  private readonly rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = path.resolve(rootDir);
  }

  private resolveSafePath(key: string): string {
    const normalizedKey = key.replace(/^\/+/, "");
    const resolved = path.resolve(this.rootDir, normalizedKey);
    if (
      resolved !== this.rootDir &&
      !resolved.startsWith(this.rootDir + path.sep)
    ) {
      throw new Error("Invalid storage key: path traversal blocked");
    }
    return resolved;
  }

  async put(
    key: string,
    data: Buffer,
    _metadata: StoredObjectMetadata
  ): Promise<StoredObjectResult> {
    const targetPath = this.resolveSafePath(key);
    await fsp.mkdir(path.dirname(targetPath), { recursive: true });
    await fsp.writeFile(targetPath, data);
    return {
      key,
      size: data.byteLength,
    };
  }

  async getStream(key: string): Promise<StorageReadStreamResult> {
    const targetPath = this.resolveSafePath(key);
    const stat = await fsp.stat(targetPath);
    return {
      stream: fs.createReadStream(targetPath),
      size: stat.size,
    };
  }

  async delete(key: string): Promise<void> {
    const targetPath = this.resolveSafePath(key);
    try {
      await fsp.unlink(targetPath);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
        throw err;
      }
    }
  }
}
