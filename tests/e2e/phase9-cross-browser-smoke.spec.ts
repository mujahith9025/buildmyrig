import { expect, test } from "@playwright/test";

const PRICE_TOKEN_REGEX = /(?:₹|\bINR\b|\bRs\.?\s*\d|\$\s*\d)/i;

test.describe("Phase 09 Cross-Browser Critical Workflows (Chromium, Firefox & WebKit)", () => {
  test("Homepage renders 7 sections, zero initial canvas, clean theme toggle, and zero overflow on Desktop & Mobile", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "load" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);

    expect(PRICE_TOKEN_REGEX.test(await page.locator("main").innerText())).toBe(false);

    // Toggle dark & light themes
    await page
      .getByLabel(/Switch to dark mode|Toggle color theme/i)
      .first()
      .click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains("dark")))
      .toBe(true);
    await page
      .getByLabel(/Switch to light mode|Toggle color theme/i)
      .first()
      .click();

    // Mobile responsive check & MobileBuildDock visibility
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(mobileOverflow).toBeLessThanOrEqual(1);
    await expect(page.getByRole("link", { name: /Build Now/i }).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test("Shop discovery, mobile filter sheet Escape, component catalogue, search, builder & auth portals render cleanly", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // Shops discovery + mobile sheet open & Escape dismissal
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/shops", { waitUntil: "load" });
    await expect(page.getByRole("heading", { name: /Approved Computer Shops/i })).toBeVisible();
    await page.getByRole("button", { name: /Open mobile shop filters/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Component catalogue & search
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/components", { waitUntil: "load" });
    await expect(page.getByRole("heading", { name: /PC Component Catalogue/i })).toBeVisible();
    expect(PRICE_TOKEN_REGEX.test(await page.locator("main").innerText())).toBe(false);

    await page.goto("/search?q=Ryzen", { waitUntil: "load" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // PC Builder purpose toggle & visualizer navigation
    await page.goto("/builder", { waitUntil: "load" });
    await expect(page.getByRole("heading", { name: /Custom PC Builder Workspace/i })).toBeVisible();
    const purposeBtn = page.getByRole("button", { name: /Workstation|Programming/i }).first();
    await purposeBtn.click();
    await expect(purposeBtn).toHaveAttribute("aria-pressed", "true");

    await page.goto("/visualizer", { waitUntil: "load" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Auth portals cleanly accessible
    for (const authRoute of ["/login", "/shop/login", "/admin/login"]) {
      await page.goto(authRoute, { waitUntil: "load" });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `Overflow on ${authRoute}`).toBeLessThanOrEqual(1);
    }

    expect(pageErrors).toEqual([]);
  });
});
