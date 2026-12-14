import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/api/errors";
import {
  checkDistributedRateLimit,
  enforceDistributedRateLimit,
  getClientRateLimitKey,
  resetRateLimitBucketsForTest,
} from "@/lib/security/rate-limit";

describe("Stage 07 Distributed Rate Limiting & Fallback Behavior", () => {
  const originalUrl = process.env.UPSTASH_REDIS_REST_URL;
  const originalToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  beforeEach(() => {
    resetRateLimitBucketsForTest();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterEach(() => {
    if (originalUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = originalUrl;

    if (originalToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = originalToken;

    vi.restoreAllMocks();
  });

  it("extracts bounded client rate-limit keys safely without oversized header pollution", () => {
    const req = new Request("http://localhost:3000/api/v1/search", {
      headers: {
        "x-forwarded-for": `${"198.51.100.42".repeat(12)}, 10.0.0.1`,
      },
    });
    const key = getClientRateLimitKey(req, "global-search", "user@example.com");
    expect(key.startsWith("global-search:")).toBe(true);
    expect(key.length).toBeLessThan(190);
  });

  it("uses in-memory sliding-window backend when Upstash env variables are unset", async () => {
    const first = await checkDistributedRateLimit("login:1.2.3.4:user", 2, 60_000, { now: 1000 });
    const second = await checkDistributedRateLimit("login:1.2.3.4:user", 2, 60_000, { now: 2000 });
    const third = await checkDistributedRateLimit("login:1.2.3.4:user", 2, 60_000, { now: 3000 });

    expect(first).toMatchObject({ allowed: true, remaining: 1, backend: "in-memory" });
    expect(second).toMatchObject({ allowed: true, remaining: 0, backend: "in-memory" });
    expect(third).toMatchObject({ allowed: false, remaining: 0, backend: "in-memory" });
    expect(third.retryAfterSeconds).toBeGreaterThanOrEqual(58);
  });

  it("executes atomic Upstash REST pipeline and rejects excess requests with HTTP 429 AppError", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://example-redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret-test-token";

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("https://example-redis.upstash.io/pipeline");
      expect((init?.headers as Record<string, string>)?.Authorization).toBe(
        "Bearer secret-test-token",
      );
      return new Response(JSON.stringify([{ result: 11 }, { result: 0 }, { result: 42_000 }]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    await expect(
      enforceDistributedRateLimit("login:10.0.0.1:a", 10, 60_000, {
        fetchImpl: mockFetch as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject<Partial<AppError>>({
      code: "RATE_LIMITED",
      status: 429,
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("fails open to in-memory limiter when Upstash endpoint throws or returns HTTP 503", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://example-redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret-test-token";

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const mockFetch = vi.fn(async () => new Response("unavailable", { status: 503 }));

    const result = await checkDistributedRateLimit("search:9.9.9.9:anon", 5, 60_000, {
      fetchImpl: mockFetch as unknown as typeof fetch,
      now: 120_000,
    });

    expect(result).toMatchObject({ allowed: true, remaining: 4, backend: "in-memory" });
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it("caps local fallback tightly under bounded-strict policy when configured Upstash fails", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://example-redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret-test-token";

    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const mockFetch = vi.fn(async () => new Response("unavailable", { status: 503 }));

    // Nominal maxRequests=10 -> bounded-strict caps local fallback to ceil(10 / 3) = 4
    for (let i = 0; i < 4; i += 1) {
      const allowed = await checkDistributedRateLimit("login:10.0.0.9:u", 10, 60_000, {
        fetchImpl: mockFetch as unknown as typeof fetch,
        now: 200_000 + i * 100,
        failPolicy: "bounded-strict",
      });
      expect(allowed).toMatchObject({
        allowed: true,
        backend: "in-memory",
        failPolicyApplied: "bounded-strict",
      });
    }

    await expect(
      enforceDistributedRateLimit("login:10.0.0.9:u", 10, 60_000, {
        fetchImpl: mockFetch as unknown as typeof fetch,
        now: 200_500,
        failPolicy: "bounded-strict",
      }),
    ).rejects.toMatchObject<Partial<AppError>>({
      code: "RATE_LIMITED",
      status: 429,
    });
  });

  it("rejects immediately under fail-closed policy when configured Upstash fails", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://example-redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret-test-token";

    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const mockFetch = vi.fn(async () => new Response("unavailable", { status: 503 }));

    const result = await checkDistributedRateLimit("admin:10.0.0.9:op", 10, 60_000, {
      fetchImpl: mockFetch as unknown as typeof fetch,
      now: 300_000,
      failPolicy: "fail-closed",
    });

    expect(result).toMatchObject({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 30,
      backend: "fail-closed",
      failPolicyApplied: "fail-closed",
    });
  });
});
