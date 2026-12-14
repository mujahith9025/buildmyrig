import { AppError } from "@/lib/api/errors";
import { getServerRateLimitRedisEnv } from "@/lib/env";
import { logEvent } from "@/lib/logger";

type WindowBucket = {
  timestamps: number[];
};

const buckets = new Map<string, WindowBucket>();
const UPSTASH_KEY_PREFIX = "bmr:rl:";
const UPSTASH_TIMEOUT_MS = 1500;
let lastFallbackWarnAt = 0;

export type RateLimitFailPolicy = "fail-open-local" | "bounded-strict" | "fail-closed";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  backend?: "upstash-redis" | "in-memory" | "fail-closed";
  failPolicyApplied?: RateLimitFailPolicy;
}

function sanitizeRateLimitSegment(input: string, maxLen = 64): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._:@-]/g, "_")
    .slice(0, maxLen);
}

/**
 * Extracts a client key safely from request headers for rate limiting.
 * Caps segment length to prevent unbounded key memory growth from spoofed headers.
 */
export function getClientRateLimitKey(request: Request, scope: string, suffix?: string): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  const forwardedFirst = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const rawIp = realIp || forwardedFirst || "local-client";
  const safeIp = sanitizeRateLimitSegment(rawIp, 64) || "local-client";
  const safeScope = sanitizeRateLimitSegment(scope, 48) || "default";

  if (!suffix) {
    return `${safeScope}:${safeIp}`;
  }
  const safeSuffix = sanitizeRateLimitSegment(suffix, 64);
  return safeSuffix ? `${safeScope}:${safeIp}:${safeSuffix}` : `${safeScope}:${safeIp}`;
}

/**
 * Synchronous in-memory sliding-window rate limiter used for single-instance runtimes,
 * unit tests, and automatic fail-open fallback when Upstash Redis is unconfigured or unreachable.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  const cutoff = now - windowMs;
  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      backend: "in-memory",
    };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
    retryAfterSeconds: 0,
    backend: "in-memory",
  };
}

export function enforceRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  now = Date.now(),
): void {
  const result = checkRateLimit(key, maxRequests, windowMs, now);
  if (!result.allowed) {
    logEvent("warn", "API rate limit exceeded", {
      scope: key.split(":")[0] ?? "unknown",
      backend: result.backend ?? "in-memory",
      retryAfterSeconds: result.retryAfterSeconds,
    });
    throw new AppError(
      "RATE_LIMITED",
      `Too many requests. Please wait ${result.retryAfterSeconds} seconds and try again.`,
      429,
      { retryAfterSeconds: result.retryAfterSeconds },
    );
  }
}

interface UpstashCommandResult {
  result?: unknown;
  error?: string;
}

/**
 * Multi-region distributed fixed-window limiter backed by Upstash Redis REST pipeline.
 * - When Upstash credentials are unset (e.g., local dev/test), uses local sliding-window limiter.
 * - When Upstash IS configured but unreachable/errored, applies `failPolicy`:
 *   - "fail-open-local" (default): falls back to local sliding-window with `maxRequests`.
 *   - "bounded-strict": falls back to local sliding-window capped at ceil(maxRequests / 3) (min 1)
 *     to resist multi-isolate brute-force amplification during Redis outages without hard lockout.
 *   - "fail-closed": rejects immediately with retryAfterSeconds=30.
 */
export async function checkDistributedRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  deps?: { fetchImpl?: typeof fetch; now?: number; failPolicy?: RateLimitFailPolicy },
): Promise<RateLimitResult> {
  const { restUrl, restToken } = getServerRateLimitRedisEnv();
  const now = deps?.now ?? Date.now();
  const failPolicy: RateLimitFailPolicy = deps?.failPolicy ?? "fail-open-local";

  if (!restUrl || !restToken) {
    return checkRateLimit(key, maxRequests, windowMs, now);
  }

  const redisKey = `${UPSTASH_KEY_PREFIX}${key}`;
  const normalizedUrl = restUrl.replace(/\/+$/, "");
  const fetchFn = deps?.fetchImpl ?? fetch;

  try {
    const res = await fetchFn(`${normalizedUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["PEXPIRE", redisKey, windowMs, "NX"],
        ["PTTL", redisKey],
      ]),
      signal: AbortSignal.timeout(UPSTASH_TIMEOUT_MS),
    });

    if (!res.ok) {
      throw new Error(`Upstash HTTP ${res.status}`);
    }

    const payload = (await res.json()) as UpstashCommandResult[];
    if (!Array.isArray(payload) || payload.length < 3 || payload[0]?.error) {
      throw new Error(payload[0]?.error ?? "Invalid Upstash pipeline response");
    }

    const count = Number(payload[0]?.result);
    const pttl = Number(payload[2]?.result);
    if (!Number.isFinite(count)) {
      throw new Error("Non-numeric Upstash INCR result");
    }

    // Repair missing TTL defensively if an earlier write was interrupted before expiry attached
    if (pttl === -1) {
      void fetchFn(`${normalizedUrl}/pexpire/${encodeURIComponent(redisKey)}/${windowMs}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${restToken}` },
        signal: AbortSignal.timeout(UPSTASH_TIMEOUT_MS),
      }).catch(() => undefined);
    }

    if (count > maxRequests) {
      const effectiveTtlMs = pttl > 0 ? pttl : windowMs;
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil(effectiveTtlMs / 1000)),
        backend: "upstash-redis",
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - count),
      retryAfterSeconds: 0,
      backend: "upstash-redis",
    };
  } catch (err) {
    if (now - lastFallbackWarnAt > 60_000) {
      lastFallbackWarnAt = now;
      logEvent("warn", "Distributed rate limiter unavailable; applying outage fail policy", {
        scope: key.split(":")[0] ?? "unknown",
        failPolicy,
        errorName: err instanceof Error ? err.name : typeof err,
      });
    }

    if (failPolicy === "fail-closed") {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: 30,
        backend: "fail-closed",
        failPolicyApplied: failPolicy,
      };
    }

    const effectiveMax =
      failPolicy === "bounded-strict"
        ? Math.max(1, Math.min(maxRequests, Math.ceil(maxRequests / 3)))
        : maxRequests;

    const fallback = checkRateLimit(key, effectiveMax, windowMs, now);
    return {
      ...fallback,
      failPolicyApplied: failPolicy,
    };
  }
}

export async function enforceDistributedRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  deps?: { fetchImpl?: typeof fetch; now?: number; failPolicy?: RateLimitFailPolicy },
): Promise<void> {
  const result = await checkDistributedRateLimit(key, maxRequests, windowMs, deps);
  if (!result.allowed) {
    logEvent("warn", "Distributed API rate limit exceeded", {
      scope: key.split(":")[0] ?? "unknown",
      backend: result.backend ?? "upstash-redis",
      retryAfterSeconds: result.retryAfterSeconds,
    });
    throw new AppError(
      "RATE_LIMITED",
      `Too many requests. Please wait ${result.retryAfterSeconds} seconds and try again.`,
      429,
      { retryAfterSeconds: result.retryAfterSeconds },
    );
  }
}

export function resetRateLimitBucketsForTest(): void {
  buckets.clear();
  lastFallbackWarnAt = 0;
}
