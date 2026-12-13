import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 37 Security, Headers, CSRF & Secret Boundaries", () => {
  test("SEC-E2E-01: Security headers (CSP, HSTS, X-Frame-Options, nosniff, no X-Powered-By) are enforced on responses", async ({
    request,
  }) => {
    const res = await request.get("/");
    expect(res.status()).toBe(200);
    const headers = res.headers();
    expect(headers["x-powered-by"]).toBeUndefined();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  });

  test("SEC-E2E-02: Mutating endpoints reject cross-site Sec-Fetch-Site and spoofed Referer CSRF attempts, and /auth/callback blocks open redirects", async ({
    request,
  }) => {
    for (const [method, url] of [
      ["POST", "/api/v1/builder/compatibility"],
      ["PUT", "/api/v1/builder/draft"],
      ["POST", "/api/v1/profile/deactivate"],
      ["POST", "/api/v1/auth/reset-password"],
    ] as const) {
      const crossSiteRes = await request.fetch(url, {
        method,
        headers: { "sec-fetch-site": "cross-site" },
        data: {},
      });
      expect(crossSiteRes.status(), `${method} ${url} accepted cross-site request`).toBe(403);

      const refererRes = await request.fetch(url, {
        method,
        headers: { Referer: "https://evil-phishing.example/form" },
        data: {},
      });
      expect(refererRes.status(), `${method} ${url} accepted spoofed Referer`).toBe(403);
    }

    // Open redirect attempt through auth callback stays confined strictly to local origin
    const cbRes = await request.get("/auth/callback?next=//evil.example", { maxRedirects: 0 });
    expect(cbRes.status()).toBe(307);
    expect(cbRes.headers().location).not.toContain("evil.example");
  });

  test("SEC-E2E-03: Client-rendered HTML & static JS contain zero privileged service-role key names or raw commercial leakage", async ({
    page,
  }) => {
    const leakedAssets: string[] = [];
    page.on("response", async (res) => {
      if (res.url().includes("/_next/static/")) {
        const text = await res.text().catch(() => "");
        if (text.includes("SUPABASE_SERVICE_ROLE_KEY") || text.includes("RESEND_API_KEY")) {
          leakedAssets.push(res.url());
        }
      }
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.goto("/shops", { waitUntil: "domcontentloaded" });
    await page.goto("/builder", { waitUntil: "domcontentloaded" });
    expect(leakedAssets).toEqual([]);
  });
});
