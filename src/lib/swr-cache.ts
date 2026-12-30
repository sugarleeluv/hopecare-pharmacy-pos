"use client";

interface CacheEntry<T> {
  data: T;
  updatedAt: number;
}

interface SwrCacheOptions {
  persist?: boolean;
  maxAgeMs?: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const STORAGE_PREFIX = "hopecare-swr:";

export function getSwrCache<T>(
  key: string,
  options?: SwrCacheOptions
): T | null {
  const maxAgeMs = options?.maxAgeMs;
  const now = Date.now();

  const mem = memoryCache.get(key);
  if (mem) {
    if (!maxAgeMs || now - mem.updatedAt <= maxAgeMs) {
      return mem.data as T;
    }
    memoryCache.delete(key);
  }

  if (options?.persist && typeof window !== "undefined") {
    try {
      const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CacheEntry<T>;
      if (!parsed || typeof parsed.updatedAt !== "number") return null;
      if (maxAgeMs && now - parsed.updatedAt > maxAgeMs) {
        window.sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
        return null;
      }
      memoryCache.set(key, parsed as CacheEntry<unknown>);
      return parsed.data;
    } catch {
      return null;
    }
  }

  return null;
}

export function setSwrCache<T>(
  key: string,
  data: T,
  options?: Pick<SwrCacheOptions, "persist">
): void {
  const entry: CacheEntry<T> = {
    data,
    updatedAt: Date.now(),
  };
  memoryCache.set(key, entry as CacheEntry<unknown>);

  if (options?.persist && typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(
        `${STORAGE_PREFIX}${key}`,
        JSON.stringify(entry)
      );
    } catch {
      // ignore storage quota errors
    }
  }
}

export function invalidateSwrCache(prefix?: string): void {
  if (!prefix) {
    memoryCache.clear();
    if (typeof window !== "undefined") {
      try {
        const toDelete: string[] = [];
        for (let i = 0; i < window.sessionStorage.length; i += 1) {
          const k = window.sessionStorage.key(i);
          if (k && k.startsWith(STORAGE_PREFIX)) toDelete.push(k);
        }
        toDelete.forEach((k) => window.sessionStorage.removeItem(k));
      } catch {
        // ignore storage errors
      }
    }
    return;
  }

  for (const key of Array.from(memoryCache.keys())) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }

  if (typeof window !== "undefined") {
    try {
      const storageTarget = `${STORAGE_PREFIX}${prefix}`;
      const toDelete: string[] = [];
      for (let i = 0; i < window.sessionStorage.length; i += 1) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith(storageTarget)) toDelete.push(k);
      }
      toDelete.forEach((k) => window.sessionStorage.removeItem(k));
    } catch {
      // ignore storage errors
    }
  }
}
