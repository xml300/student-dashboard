import type { Readable } from "node:stream";

export interface StoredObjectMetadata {
  contentType: string;
  originalName: string;
}

export interface StoredObjectResult {
  key: string;
  size: number;
}

export interface StorageReadStreamResult {
  stream: Readable;
  size?: number;
}

/**
 * Pluggable storage adapter contract for uploaded files (excuse attachments, etc.).
 * Swap LocalDiskStorageAdapter for S3/R2/GCS without touching route handlers.
 */
export interface FileStorageAdapter {
  readonly driver: string;
  put(
    key: string,
    data: Buffer,
    metadata: StoredObjectMetadata
  ): Promise<StoredObjectResult>;
  getStream(key: string): Promise<StorageReadStreamResult>;
  delete(key: string): Promise<void>;
}
