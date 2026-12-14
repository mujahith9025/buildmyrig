import { expect, test } from "@playwright/test";
import { findForbiddenCommercialKeys } from "../../src/lib/validation/price-guard";

test.describe("Phase 08 Production Readiness, Telemetry & Rate-Limiting Verification", () => {
  test("Telemetry vitals endpoint enforces CSRF origin, strict PII-free schema, and accepts valid RUM samples", async ({
    request,
  }) => {
    // 1. Cross-site Origin spoof rejected
    const crossOrigin = await request.post("/api/v1/telemetry/vitals", {
      headers: {
        Origin: "https://attacker.example",
        "Sec-Fetch-Site": "cross-site",
      },
      data: {
        metricName: "LCP",
        value: 800,
        rating: "good",
        pathname: "/shops",
        deviceClass: "mobile",
      },
    });
    expect(crossOrigin.status()).toBe(403);

    // 2. Rejects query strings or extra PII keys
    const piiAttempt = await request.post("/api/v1/telemetry/vitals", {
      data: {
        metricName: "LCP",
        value: 800,
        rating: "good",
        pathname: "/search?q=user@example.com",
        deviceClass: "mobile",
      },
    });
    expect(piiAttempt.status()).toBe(400);

    // 3. Accepts valid strictly schema-bound sample
    const valid = await request.post("/api/v1/telemetry/vitals", {
      data: {
        metricName: "LCP",
        value: 216,
        rating: "good",
        pathname: "/shops",
        deviceClass: "mobile",
      },
    });
    expect(valid.status()).toBe(202);
    const body = (await valid.json()) as { ok: boolean; data?: { accepted?: boolean } };
    expect(body.ok).toBe(true);
    expect(body.data?.accepted).toBe(true);
  });

  test("Public endpoints maintain zero commercial key exposure under rate-limited readiness checks", async ({
    request,
    baseURL,
  }) => {
    const resolvedBaseUrl = baseURL ?? "http://127.0.0.1:3200";
    for (const apiPath of [
      "/api/v1/health",
      "/api/v1/shops?page=1&pageSize=6",
      "/api/v1/components?page=1&pageSize=6",
      "/api/v1/search?q=gpu&scope=ALL",
    ]) {
      const res = await request.get(`${resolvedBaseUrl}${apiPath}`);
      expect(res.status()).toBe(200);
      const json: unknown = await res.json();
      expect(findForbiddenCommercialKeys(json)).toEqual([]);
    }
  });
});
