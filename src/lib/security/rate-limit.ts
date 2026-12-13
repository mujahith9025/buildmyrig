import { AppError } from "@/lib/api/errors";

type WindowBucket = {
  timestamps: number[];
};

const buckets = new Map<string, WindowBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Extracts a client key safely from request headers for sliding-window throttling.
 */
export function getClientRateLimitKey(request: Request, scope: string, suffix?: string): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const ip = forwardedFor?.split(",")[0]?.trim() || realIp?.trim() || "local-client";
  return suffix ? `${scope}:${ip}:${suffix.toLowerCase()}` : `${scope}:${ip}`;
}

/**
 * In-memory sliding-window rate limiter suitable for single-instance runtimes and unit tests.
 * Production multi-region deployments should layer distributed Redis/KV rate limiting alongside this check.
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
    };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
    retryAfterSeconds: 0,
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
}
