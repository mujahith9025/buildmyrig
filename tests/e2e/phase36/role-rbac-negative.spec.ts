import { expect, test } from "@playwright/test";

test.describe("Phase 36 RBAC Boundary & Negative Verification", () => {
  test("NEG-RBAC-01: Protected routes across Customer, Shop Owner, and Super Admin portals enforce 307 auth redirects and noindex headers", async ({
    request,
  }) => {
    const customerPrivate = [
      "/account",
      "/account/settings",
      "/my-builds",
      "/my-enquiries",
      "/notifications",
    ];
    for (const path of customerPrivate) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), `${path} allowed anonymous access`).toBe(307);
      expect(res.headers().location).toContain("/login");
    }

    const shopProtected = [
      "/shop/pending",
      "/shop/dashboard",
      "/shop/profile",
      "/shop/inventory",
      "/shop/enquiries",
      "/shop/follow-ups",
      "/shop/customers",
      "/shop/reviews",
      "/shop/reports",
      "/shop/settings",
      "/shop/search",
    ];
    for (const path of shopProtected) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), `${path} allowed anonymous access`).toBe(307);
      expect(res.headers().location).toContain("/shop/login");
      expect(res.headers()["x-robots-tag"]).toContain("noindex");
    }

    const adminProtected = [
      "/admin/dashboard",
      "/admin/shops",
      "/admin/shop-performance",
      "/admin/users",
      "/admin/categories",
      "/admin/components",
      "/admin/enquiries",
      "/admin/reviews",
      "/admin/analytics",
      "/admin/audit-logs",
      "/admin/settings",
      "/admin/search",
    ];
    for (const path of adminProtected) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), `${path} allowed anonymous access`).toBe(307);
      expect(res.headers().location).toContain("/admin/login");
      expect(res.headers()["x-robots-tag"]).toContain("noindex");
    }
  });

  test("NEG-API-01: Invalid payloads, spoofed CSRF origins, malformed IDs, and unauthorized API mutations fail safely", async ({
    request,
  }) => {
    // 1. Spoofed cross-origin CSRF attempt on state-mutating endpoints
    const csrfAttempt = await request.post("/api/v1/reviews", {
      headers: { Origin: "https://malicious-attacker.example" },
      data: {},
    });
    expect([401, 403]).toContain(csrfAttempt.status());

    // 2. Invalid search scope rejected with 400 VALIDATION_ERROR
    const invalidScope = await request.get("/api/v1/search?q=cpu&scope=HACKED_SCOPE");
    expect(invalidScope.status()).toBe(400);
    const scopeJson = (await invalidScope.json()) as { error?: { code?: string } };
    expect(scopeJson.error?.code).toBe("VALIDATION_ERROR");

    // 3. Compatibility check rejects invalid payload structure without crashing
    const badCompat = await request.post("/api/v1/builder/compatibility", {
      data: { items: "invalid-not-an-array" },
    });
    expect(badCompat.status()).toBe(400);

    // 4. Invalid shop/component slugs return clean 404 Not Found UI (never 500 Internal Server Error)
    const missingShop = await request.get("/shops/nonexistent-qa-shop-99999");
    expect(missingShop.status()).toBe(404);

    const missingComp = await request.get("/components/nonexistent-qa-part-99999");
    expect(missingComp.status()).toBe(404);

    // 5. Price-guard rejects injected price filters cleanly
    const priceCompare = await request.get(
      "/api/v1/compare/components?ids=11111111-1111-4111-8111-111111111111,22222222-2222-4222-8222-222222222222&maxPrice=25000",
    );
    expect(priceCompare.status()).toBe(400);
  });

  test("NEG-UI-01: Global Search network interruption & form validation errors show graceful recoverable states", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Simulate network failure on /api/v1/search during suggestion typing
    await page.route("**/api/v1/search**", (route) => route.abort("failed"));
    await page.getByRole("button", { name: /Open global search/i }).click();
    await page.locator("#global-search-modal-input").fill("Ryzen");
    await expect(page.getByText(/Network error while searching|Unable to fetch/i)).toBeVisible({
      timeout: 5000,
    });
    await testInfo.attach("search-network-error", {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });
    await page.unroute("**/api/v1/search**");

    // Invalid empty submits on Shop Login & Admin Login validate cleanly
    await page.goto("/shop/login", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Sign In/i }).click();
    await expect(page.getByText(/valid email/i)).toBeVisible();

    await page.goto("/admin/login", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Sign In/i }).click();
    await expect(page.getByText(/valid email/i)).toBeVisible();
  });
});
