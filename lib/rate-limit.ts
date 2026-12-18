import { headers } from "next/headers";

interface BucketEntry {
  count: number;
  resetAt: number;
}

const globalForRateLimit = globalThis as unknown as {
  __alyshopRateLimits?: Map<string, BucketEntry>;
};

function getStore(): Map<string, BucketEntry> {
  if (!globalForRateLimit.__alyshopRateLimits) {
    globalForRateLimit.__alyshopRateLimits = new Map();
  }
  return globalForRateLimit.__alyshopRateLimits;
}

export async function getRequestClientIp(): Promise<string> {
  try {
    const hdrs = await headers();
    const xff = hdrs.get("x-forwarded-for");
    if (xff) {
      const first = xff.split(",")[0]?.trim();
      if (first) return first.slice(0, 64);
    }
    const realIp = hdrs.get("x-real-ip")?.trim();
    if (realIp) return realIp.slice(0, 64);
  } catch {
    // Ignore outside HTTP request lifecycle
  }
  return "unknown";
}

/**
 * Lightweight fixed-window rate limiter.
 * Returns `true` when request is allowed, `false` when rate limit is exceeded.
 */
export function checkRateLimit(
  key: string,
  maxHits: number,
  windowMs: number
): boolean {
  const store = getStore();
  const now = Date.now();

  // Opportunistic cleanup to keep memory bounded
  if (store.size > 1000) {
    for (const [k, v] of store.entries()) {
      if (v.resetAt <= now) {
        store.delete(k);
      }
    }
  }

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (existing.count >= maxHits) {
    return false;
  }

  existing.count += 1;
  return true;
}
