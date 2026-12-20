/**
 * Best-effort per-client rate limiting for warm Vercel Node.js instances.
 *
 * This is an abuse/friction control, not a distributed quota system: serverless
 * instances do not share memory. For high-traffic public launches, add a shared
 * edge/KV limiter as a separate infrastructure control.
 */
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 10;
const MINIMUM_INTERVAL_MS = 2_000;
const MAX_TRACKED_CLIENTS = 4_096;

type ClientBucket = {
  timestamps: number[];
  lastSeenAt: number;
};

const globalForRateLimit = globalThis as typeof globalThis & {
  __hafezSelectionBuckets?: Map<string, ClientBucket>;
};

const buckets =
  globalForRateLimit.__hafezSelectionBuckets ??
  (globalForRateLimit.__hafezSelectionBuckets = new Map<string, ClientBucket>());

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function consumeSelectionSlot(clientKey: string, now = Date.now()): RateLimitDecision {
  const key = clientKey.trim().slice(0, 128) || "unknown";
  const bucket = buckets.get(key) ?? { timestamps: [], lastSeenAt: now };
  const recent = bucket.timestamps.filter((timestamp) => now - timestamp < WINDOW_MS);
  const lastRequest = recent.at(-1);

  let retryAfterMs = 0;
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    retryAfterMs = Math.max(retryAfterMs, recent[0] + WINDOW_MS - now);
  }
  if (lastRequest !== undefined && now - lastRequest < MINIMUM_INTERVAL_MS) {
    retryAfterMs = Math.max(retryAfterMs, lastRequest + MINIMUM_INTERVAL_MS - now);
  }

  bucket.timestamps = recent;
  bucket.lastSeenAt = now;

  if (retryAfterMs > 0) {
    buckets.set(key, bucket);
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
    };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);

  if (buckets.size > MAX_TRACKED_CLIENTS) {
    for (const [trackedKey, trackedBucket] of buckets) {
      if (now - trackedBucket.lastSeenAt >= WINDOW_MS) buckets.delete(trackedKey);
      if (buckets.size <= MAX_TRACKED_CLIENTS) break;
    }
    while (buckets.size > MAX_TRACKED_CLIENTS) {
      const oldestKey = buckets.keys().next().value as string | undefined;
      if (!oldestKey) break;
      buckets.delete(oldestKey);
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function getClientRateLimitKey(headers: Headers): string {
  // Vercel overwrites these headers with the public client IP at the edge.
  return (
    headers.get("x-vercel-forwarded-for") ??
    headers.get("x-forwarded-for") ??
    "unknown"
  ).split(",")[0].trim().slice(0, 128);
}
