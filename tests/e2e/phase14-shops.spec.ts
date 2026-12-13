import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 14 Multi-Vendor Shop & Public Storefront Verification", () => {
  test("Public shop API returns zero pricing or private shop governance fields and 404 for unknown shops", async ({
    request,
  }) => {
    const listRes = await request.get("/api/v1/shops");
    expect(listRes.status()).toBe(200);
    const listBody = await listRes.text();
    expect(listBody).not.toContain("owner_user_id");
    expect(listBody).not.toContain("purchase_price");

    const unknownRes = await request.get("/api/v1/shops/nonexistent-shop-xyz");
    expect(unknownRes.status()).toBe(404);
  });

  test("All Phase 14 private shop endpoints and pages deny unauthenticated access cleanly", async ({
    request,
  }) => {
    for (const url of ["/api/v1/shop/dashboard", "/api/v1/shop/profile", "/api/v1/shop/members"]) {
      const res = await request.get(url);
      expect([401, 403, 503], `${url} must reject anonymous callers`).toContain(res.status());
    }

    const toggleAttempt = await request.patch("/api/v1/shop/status", {
      data: { isActive: false },
    });
    expect([401, 403, 503]).toContain(toggleAttempt.status());

    for (const route of ["/shop/dashboard", "/shop/profile", "/shop/settings"]) {
      const res = await request.get(route, { maxRedirects: 0 });
      expect(res.status()).toBe(307);
      expect(res.headers().location).toContain(`/shop/login?next=${encodeURIComponent(route)}`);
    }
  });

  test("Public /shops renders cleanly with mobile inputs, zero overflow, and 0 Axe severe violations, while /shops/unknown returns 404", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/shops", { waitUntil: "domcontentloaded" });

    await expect(page.getByRole("heading", { name: /Approved Computer Shops/i })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);

    const missingPageRes = await page.goto("/shops/nonexistent-shop-xyz", {
      waitUntil: "domcontentloaded",
    });
    expect(missingPageRes?.status()).toBe(404);
  });
});
