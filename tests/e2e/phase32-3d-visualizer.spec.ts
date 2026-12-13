import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 32 Interactive 3D PC Builder & Cabinet Visualization", () => {
  test("/visualizer renders responsively across 320px–1440px with working mode tabs, 2D fallback toggle, and 0 severe Axe issues", async ({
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
      await page.goto("/visualizer", { waitUntil: "domcontentloaded" });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `/visualizer overflowed at ${vp.width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/visualizer", { waitUntil: "domcontentloaded" });

    await expect(
      page
        .getByText(/Approximate generic ATX reference enclosure|Geometry & Scale Accuracy Notice/i)
        .first(),
    ).toBeVisible();

    // Verify View Mode tabs & Accessible 2D Fallback toggle work cleanly
    await page.getByRole("tab", { name: /Exploded Assembly/i }).click();
    await expect(page.getByRole("tab", { name: /Exploded Assembly/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    const fallbackBtn = page.getByRole("button", { name: /2D Schematic Fallback|Try 3D View/i });
    await fallbackBtn.click();
    await expect(page.getByText(/2D Schematic Fallback View Active/i)).toBeVisible();

    // Wait for button variant transition-colors duration-150 to settle before contrast check
    await page.waitForTimeout(250);

    // Verify Return to 2D Builder navigation stays functional
    await expect(page.getByRole("link", { name: /Return to 2D Builder/i })).toBeVisible();

    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      axeResults.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
    ).toEqual([]);
  });

  test("2D PC Builder continues independently and includes 3D Cabinet Preview link", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/builder", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("link", { name: /3D Cabinet Preview/i })).toBeVisible();
  });
});
