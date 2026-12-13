import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 16 Shop Inventory & Customer Availability", () => {
  test("Unauthenticated requests to /shop/inventory page and inventory APIs fail safely", async ({
    request,
  }) => {
    const pageRedirect = await request.get("/shop/inventory", { maxRedirects: 0 });
    expect(pageRedirect.status()).toBe(307);
    expect(pageRedirect.headers().location).toContain(
      `/shop/login?next=${encodeURIComponent("/shop/inventory")}`,
    );

    for (const endpoint of [
      "/api/v1/shop/inventory",
      "/api/v1/shop/inventory/summary",
      "/api/v1/shop/inventory/master",
    ]) {
      const res = await request.get(endpoint);
      expect([401, 403, 503]).toContain(res.status());
    }

    const postAttempt = await request.post("/api/v1/shop/inventory", {
      data: { componentId: "00000000-0000-4000-8000-000000000001" },
    });
    expect([401, 403, 503]).toContain(postAttempt.status());

    const patchAttempt = await request.patch(
      "/api/v1/shop/inventory/00000000-0000-4000-8000-000000000001",
      {
        data: { availabilityStatus: "AVAILABLE" },
      },
    );
    expect([401, 403, 503]).toContain(patchAttempt.status());

    const deleteAttempt = await request.delete(
      "/api/v1/shop/inventory/00000000-0000-4000-8000-000000000001",
    );
    expect([401, 403, 503]).toContain(deleteAttempt.status());
  });

  test("Customer shop component availability endpoint rejects price queries and returns safe errors without commercial data", async ({
    request,
  }) => {
    const priceQueryAttempt = await request.get("/api/v1/shops/demo-shop/components?minPrice=1000");
    expect(priceQueryAttempt.status()).toBe(400);

    const sortPriceAttempt = await request.get(
      "/api/v1/shops/demo-shop/components?sort=price_desc",
    );
    expect(sortPriceAttempt.status()).toBe(400);

    const missingShopRes = await request.get("/api/v1/shops/unknown-nonexistent-shop/components");
    expect([200, 404, 503]).toContain(missingShopRes.status());
    const missingBody = await missingShopRes.text();
    if (missingShopRes.status() === 200) {
      const parsed = JSON.parse(missingBody) as {
        ok: boolean;
        data?: { configured: boolean; items: unknown[] };
      };
      expect(parsed.ok).toBe(true);
      expect(parsed.data?.configured).toBe(false);
      expect(parsed.data?.items).toEqual([]);
    }
    expect(missingBody).not.toContain("purchase_price");
    expect(missingBody).not.toContain("internal_notes");
  });

  test("Customer /components?shop=unknown-shop gracefully handles unavailable shop on mobile with 0 severe Axe issues", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/components?shop=unknown-nonexistent-shop", { waitUntil: "domcontentloaded" });

    await expect(page.getByRole("heading", { name: /PC Component Catalogue/i })).toBeVisible();
    await expect(page.getByText(/Selected Shop Unavailable/i)).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);
  });
});
