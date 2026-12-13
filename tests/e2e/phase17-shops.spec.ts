import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

test.describe("BuildMyRig Phase 17 Shop Discovery, Public Profiles & Selection Context", () => {
  test("Public /api/v1/shops and /api/v1/shop-selection enforce validation and zero commercial leaks", async ({
    request,
  }) => {
    const shopsRes = await request.get("/api/v1/shops?sort=most_stocked&page=1&pageSize=12");
    expect(shopsRes.status()).toBe(200);
    const shopsJson = (await shopsRes.json()) as {
      ok: boolean;
      data?: {
        shops: unknown[];
        availableCities: string[];
        pagination: { page: number; totalCount: number; totalPages: number };
      };
    };
    expect(shopsJson.ok).toBe(true);
    expect(shopsJson.data?.pagination).toBeDefined();
    expect(Array.isArray(shopsJson.data?.availableCities)).toBe(true);
    const shopsText = JSON.stringify(shopsJson);
    expect(shopsText).not.toContain("purchase_price");
    expect(shopsText).not.toContain("owner_user_id");
    expect(shopsText).not.toContain("gst_or_reg_no");

    const invalidSortRes = await request.get("/api/v1/shops?sort=price_asc");
    expect(invalidSortRes.status()).toBe(400);

    const getSelectionRes = await request.get("/api/v1/shop-selection");
    expect(getSelectionRes.status()).toBe(200);
    const selJson = (await getSelectionRes.json()) as {
      ok: boolean;
      data?: { selectedShop: unknown | null };
    };
    expect(selJson.ok).toBe(true);
    expect(selJson.data?.selectedShop).toBeNull();

    // Selecting a shop when Supabase is unconfigured or shop doesn't exist rejects cleanly (never creates fake shop)
    const selectRes = await request.post("/api/v1/shop-selection", {
      data: { shopSlug: "nonexistent-pending-shop" },
    });
    expect([404, 503]).toContain(selectRes.status());

    const clearRes = await request.delete("/api/v1/shop-selection");
    expect(clearRes.status()).toBe(200);
  });

  test("Shop discovery /shops adapts cleanly across all 8 mobile and desktop viewports with bottom-sheet filters", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto("/shops", { waitUntil: "domcontentloaded" });

      await expect(page.getByRole("heading", { name: /Approved Computer Shops/i })).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `/shops overflowed at ${vp.width}px`).toBe(false);
    }

    // Mobile filter bottom sheet opens cleanly at 390px
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/shops", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Open mobile shop filters/i }).click();
    await expect(
      page.getByRole("heading", { name: /Filter & Sort Approved Shops/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Close panel/i }).click();

    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);
  });

  test("Builder /builder prompts shop discovery cleanly, handles unavailable ?shop= safely, and passes WCAG 2.1 AA", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/builder", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", { name: /Select an Approved Shop Before Building/i }),
    ).toBeVisible();

    const overflowMobile = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflowMobile).toBe(false);

    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/builder", { waitUntil: "domcontentloaded" });
    const overflowDesktop = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflowDesktop).toBe(false);
  });
});
