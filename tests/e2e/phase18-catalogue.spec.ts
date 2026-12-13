import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 18 Component Browsing, Category Pages & Spec Filters", () => {
  test("Public /api/v1/components allows technical sorts, rejects price queries, and excludes price keys", async ({
    request,
  }) => {
    const catRes = await request.get("/api/v1/categories");
    expect(catRes.status()).toBe(200);

    const validSortRes = await request.get("/api/v1/components?sort=wattage_desc&brand=AMD");
    expect(validSortRes.status()).toBe(200);
    const body = await validSortRes.text();
    expect(body).not.toContain("purchase_price");
    expect(body).not.toContain("internal_selling_price");
    expect(body).not.toContain("target_margin_bps");

    const priceSortRes = await request.get("/api/v1/components?sort=price_asc");
    expect(priceSortRes.status()).toBe(400);

    const priceMinRes = await request.get("/api/v1/components?minPrice=1000");
    expect(priceMinRes.status()).toBe(400);

    const selectValidateRes = await request.post("/api/v1/components/select-validate", {
      data: { componentId: "00000000-0000-4000-8000-000000000001" },
    });
    expect([400, 404, 409, 503]).toContain(selectValidateRes.status());
  });

  test("Customer /components & /components/category/[slug] render cleanly on mobile with bottom-sheet filters and zero overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/components", { waitUntil: "domcontentloaded" });

    await expect(page.getByRole("heading", { name: /PC Component Catalogue/i })).toBeVisible();

    await page.getByRole("button", { name: /Open mobile component filters/i }).click();
    await expect(page.getByRole("heading", { name: /Filter & Sort Components/i })).toBeVisible();
    await page.getByRole("button", { name: /Close panel/i }).click();

    const overflowMobile = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflowMobile).toBe(false);

    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);

    for (const slug of ["processor", "motherboard", "gpu", "psu"]) {
      await page.goto(`/components/category/${slug}`, { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const catOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(catOverflow, `/components/category/${slug} overflowed at 390px`).toBe(false);
    }

    // Desktop layout verification
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/components", { waitUntil: "domcontentloaded" });
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(desktopOverflow).toBe(false);
  });
});
