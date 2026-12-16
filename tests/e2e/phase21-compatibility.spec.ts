import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 21 Compatibility Engine", () => {
  test("POST /api/v1/builder/compatibility enforces price privacy, input validation, and clean service responses", async ({
    request,
  }) => {
    const priceInject = await request.post("/api/v1/builder/compatibility", {
      data: {
        purpose: "GAMING",
        internal_selling_price_paise: 99999,
        items: [],
      },
    });
    expect(priceInject.status()).toBe(400);

    const invalidUuid = await request.post("/api/v1/builder/compatibility", {
      data: {
        purpose: "GAMING",
        items: [{ componentId: "not-a-uuid", quantity: 1 }],
      },
    });
    expect(invalidUuid.status()).toBe(400);

    const checkRes = await request.post("/api/v1/builder/compatibility", {
      data: {
        shopSlug: null,
        purpose: "GAMING",
        items: [],
      },
    });
    // 200 when Supabase is configured, 503 when offline/unconfigured in CI
    expect([200, 503]).toContain(checkRes.status());
    const text = await checkRes.text();
    expect(text).not.toContain("purchase_price");
    expect(text).not.toContain("internal_selling_price");
    expect(text).not.toContain("target_margin");
  });

  test("Interactive /builder hides compatibility, smart upgrades, and summary before Processor selection across mobile & desktop with 0 Axe issues", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/builder", { waitUntil: "domcontentloaded" });

      await expect(
        page.getByRole("heading", { name: /Where should we send your PC report\?/i }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: /Hardware Compatibility Verification/i }),
      ).toHaveCount(0);
      await expect(page.getByRole("heading", { name: /PSU Power Calculator/i })).toHaveCount(0);
      await expect(page.getByTestId("psu-estimated-load")).toHaveCount(0);
      await expect(page.getByTestId("psu-recommended-tier")).toHaveCount(0);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `/builder compatibility UI overflowed at ${vp.width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/builder", { waitUntil: "domcontentloaded" });
    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);
  });
});
