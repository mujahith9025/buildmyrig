import { unstable_cache } from "next/cache";

/**
 * Public-only bounded caching layer for BuildMyRig.
 *
 * SECURITY & PRIVACY BOUNDARY:
 * - Only cache anonymized, publicly visible entities (component categories,
 *   public shop rating aggregates, approved public component specs).
 * - NEVER cache customer profiles, saved builds, customer enquiries, shop
 *   private inventories/stock reservations, or admin audit data.
 */
export const PUBLIC_CACHE_TTL_SECONDS = {
  CATEGORIES: 300,
  PUBLIC_SHOPS: 60,
  PUBLIC_COMPONENTS: 120,
  PUBLIC_REVIEWS: 60,
  PUBLIC_SEARCH: 30,
} as const;

export const PUBLIC_CACHE_TAGS = {
  CATEGORIES: "public:categories",
  SHOPS: "public:shops",
  COMPONENTS: "public:components",
  REVIEWS: "public:reviews",
} as const;

type MemoryCacheEntry<T> = {
  value: T;
  expiresAt: number;
  tags: readonly string[];
};

const memoryStore = new Map<string, MemoryCacheEntry<unknown>>();
const MAX_MEMORY_CACHE_ENTRIES = 250;

export function getPublicMemoryCache<T>(key: string): T | null {
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setPublicMemoryCache<T>(
  key: string,
  value: T,
  ttlSeconds: number,
  tags: readonly string[],
): T {
  if (memoryStore.size >= MAX_MEMORY_CACHE_ENTRIES) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey) {
      memoryStore.delete(oldestKey);
    }
  }
  memoryStore.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
    tags,
  });
  return value;
}

export function invalidatePublicCacheByTag(tag: string): number {
  let cleared = 0;
  for (const [key, entry] of memoryStore.entries()) {
    if (entry.tags.includes(tag)) {
      memoryStore.delete(key);
      cleared += 1;
    }
  }
  return cleared;
}

export function clearAllPublicMemoryCacheForTest(): void {
  memoryStore.clear();
}

export async function withPublicCache<T>(
  key: string,
  ttlSeconds: number,
  tags: readonly string[],
  loader: () => Promise<T>,
): Promise<{ data: T; cacheHit: boolean }> {
  const existing = getPublicMemoryCache<T>(key);
  if (existing !== null) {
    return { data: existing, cacheHit: true };
  }

  const value = await loader();
  setPublicMemoryCache(key, value, ttlSeconds, tags);
  return { data: value, cacheHit: false };
}

/**
 * Helper wrapping Next.js `unstable_cache` safely with graceful fallback inside unit tests
 * outside an active Next.js incremental cache runtime.
 */
export async function withNextPublicDataCache<T>(
  keyParts: string[],
  revalidateSeconds: number,
  tags: string[],
  loader: () => Promise<T>,
): Promise<T> {
  try {
    const fn = unstable_cache(loader, keyParts, {
      revalidate: revalidateSeconds,
      tags,
    });
    return await fn();
  } catch {
    const cached = await withPublicCache(keyParts.join(":"), revalidateSeconds, tags, loader);
    return cached.data;
  }
}

export const CACHE_HEADERS = {
  PUBLIC_SHORT: "public, s-maxage=30, stale-while-revalidate=60",
  PUBLIC_STANDARD: "public, s-maxage=60, stale-while-revalidate=120",
  PRIVATE_NO_STORE: "private, no-store, no-cache, must-revalidate",
} as const;
