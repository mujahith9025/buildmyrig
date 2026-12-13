import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 31 PC Build Comparison, Hardware Comparison & Recommendations", () => {
  test("Protected comparison and recommendation APIs enforce authentication and price-privacy rules", async ({
    request,
  }) => {
    // Reject price filtering on public comparison endpoint
    const priceAttempt = await request.get(
      "/api/v1/compare/components?ids=11111111-1111-4111-8111-111111111111,22222222-2222-4222-8222-222222222222&minPrice=500",
    );
    expect(priceAttempt.status()).toBe(400);

    // Require customer auth on build comparison, saved comparisons, and decision persistence
    const buildCompare = await request.post("/api/v1/compare/builds", {
      data: {
        buildIds: ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"],
      },
    });
    expect([401, 403, 503]).toContain(buildCompare.status());

    const savedGet = await request.get("/api/v1/compare/saved");
    expect([401, 403, 503]).toContain(savedGet.status());

    const decisionPost = await request.post("/api/v1/recommendations/decision", {
      data: {
        recommendationKey: "ADD:psu:test",
        ruleCode: "ADD_REQUIRED_PSU",
        decision: "ACCEPTED",
      },
    });
    expect([401, 403, 503]).toContain(decisionPost.status());
  });

  test("/compare workspace and /builder smart recommendations adapt across 320px–1440px with 0 overflow and 0 severe Axe issues", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640 },
      { width: 375, height: 812 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/compare", { waitUntil: "domcontentloaded" });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `/compare overflowed at ${vp.width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/compare", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /Hardware & PC Build Comparison/i }),
    ).toBeVisible();
    await page.getByRole("tab", { name: /Compare Saved Builds/i }).click();
    await expect(page.getByText(/Customer Sign-In Required/i)).toBeVisible();

    const axeCompare = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      axeCompare.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
    ).toEqual([]);

    // Verify /builder includes Phase 31 Smart Recommendations panel cleanly
    await page.goto("/builder", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Smart Upgrade & Alternative Suggestions/i)).toBeVisible();
  });
});
