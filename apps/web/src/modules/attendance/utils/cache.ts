import { api } from "@/lib/api";

interface CacheEntry<T> {
  promise: Promise<T>;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const TTL_MS = 5_000;

export function fetchAttendanceCached<T>(path: string): Promise<T> {
  const now = Date.now();
  const existing = cache.get(path);
  if (existing && existing.expiresAt > now) {
    return existing.promise as Promise<T>;
  }
  const promise = api.get<T>(path).catch((err) => {
    cache.delete(path);
    throw err;
  });
  cache.set(path, { promise, expiresAt: now + TTL_MS });
  return promise;
}
