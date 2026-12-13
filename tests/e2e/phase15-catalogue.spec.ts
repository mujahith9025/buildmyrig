import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 15 Master Catalogue & Category Management", () => {
  test("Public catalogue endpoints reject price filters, return zero prices, and return 404 for unknown components", async ({
    request,
  }) => {
    const catRes = await request.get("/api/v1/categories");
    expect(catRes.status()).toBe(200);

    const listRes = await request.get("/api/v1/components");
    expect(listRes.status()).toBe(200);
    const listText = await listRes.text();
    expect(listText).not.toContain("purchase_price");
    expect(listText).not.toContain("unit_price");

    const priceFilterAttempt = await request.get("/api/v1/components?minPrice=1000");
    expect(priceFilterAttempt.status()).toBe(400);
    const priceSortAttempt = await request.get("/api/v1/components?sort=price_asc");
    expect(priceSortAttempt.status()).toBe(400);

    const missingComp = await request.get("/api/v1/components/nonexistent-cpu-xyz");
    expect(missingComp.status()).toBe(404);
  });

  test("Unauthorized callers cannot access admin category/component APIs or shop component proposals", async ({
    request,
  }) => {
    for (const url of ["/api/v1/admin/categories", "/api/v1/admin/components"]) {
      const res = await request.get(url);
      expect([401, 403, 503]).toContain(res.status());
    }

    const proposalAttempt = await request.post("/api/v1/shop/components/propose", {
      data: { modelName: "Fake Part" },
    });
    expect([401, 403, 503]).toContain(proposalAttempt.status());

    for (const route of ["/admin/categories", "/admin/components"]) {
      const res = await request.get(route, { maxRedirects: 0 });
      expect(res.status()).toBe(307);
      expect(res.headers().location).toContain(`/admin/login?next=${encodeURIComponent(route)}`);
    }
  });

  test("Public /components renders cleanly on mobile with 0 severe Axe issues and /components/unknown returns 404", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/components", { waitUntil: "domcontentloaded" });

    await expect(page.getByRole("heading", { name: /PC Component Catalogue/i })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);

    const missingPage = await page.goto("/components/nonexistent-sku-xyz", {
      waitUntil: "domcontentloaded",
    });
    expect(missingPage?.status()).toBe(404);
  });
});
