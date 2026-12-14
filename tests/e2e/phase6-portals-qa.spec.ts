import { mkdirSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  "docs/nuke-pc-reconstruction/phase-06-visual-qa/screenshots",
);

const ALL_PHASE6_WIDTHS = [
  { width: 320, height: 640 },
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 430, height: 932 },
  { width: 640, height: 800 },
  { width: 768, height: 1024 },
  { width: 820, height: 1180 },
  { width: 1024, height: 768 },
  { width: 1099, height: 800 },
  { width: 1100, height: 800 },
  { width: 1280, height: 800 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1600, height: 900 },
  { width: 1920, height: 1080 },
] as const;

const PORTAL_QA_ROUTES = [
  "/shops",
  "/components",
  "/builder",
  "/search",
  "/shop/login",
  "/admin/login",
] as const;

const PRICE_TOKEN_REGEX = /(?:₹|\bINR\b|\bRs\.?\s*\d|\$\s*\d)/i;

test.describe("Phase 6 Visual Fidelity, Multi-Portal Cohesion & Responsive QA", () => {
  test.beforeAll(() => {
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test("Desktop, tablet, mobile visual screenshots + desktop filter rail + zero pricing leakage + zero home canvas", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    // Preserve Phase 5 achievement: Home loads with 0 upfront WebGL <canvas>
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("canvas")).toHaveCount(0);

    // 1. /shops Desktop Light & Dark + Desktop Filter Rail verification
    await page.goto("/shops", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole("heading", { name: /Approved Computer Shops/i })).toBeVisible();
    await expect(page.getByLabel("Shop discovery filters")).toBeVisible();
    expect(PRICE_TOKEN_REGEX.test(await page.locator("main").innerText())).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "01_desktop_light_shops.png") });

    await page
      .getByLabel(/Switch to dark mode|Toggle color theme/i)
      .first()
      .click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02_desktop_dark_shops.png") });
    await page
      .getByLabel(/Switch to light mode|Toggle color theme/i)
      .first()
      .click();

    // 2. /shops Mobile Light
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "03_mobile_light_shops.png") });

    // 3. /components Desktop Light & Dark + Desktop Filter Sidebar
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/components", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole("heading", { name: /PC Component Catalogue/i })).toBeVisible();
    await expect(
      page.getByLabel("Catalogue category and technical specification filters"),
    ).toBeVisible();
    expect(PRICE_TOKEN_REGEX.test(await page.locator("main").innerText())).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "04_desktop_light_catalogue.png") });

    await page
      .getByLabel(/Switch to dark mode|Toggle color theme/i)
      .first()
      .click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "05_desktop_dark_catalogue.png") });
    await page
      .getByLabel(/Switch to light mode|Toggle color theme/i)
      .first()
      .click();

    // 4. /components Mobile Filter Sheet open state
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: /Open mobile component filters/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "06_mobile_light_catalogue_sheet.png"),
    });
    await page.getByRole("button", { name: /Close panel/i }).click();

    // 5. /builder Desktop, Tablet & Mobile
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/builder", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole("heading", { name: /Custom PC Builder Workspace/i })).toBeVisible();
    expect(PRICE_TOKEN_REGEX.test(await page.locator("main").innerText())).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "07_desktop_light_builder.png") });

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "09_tablet_light_builder.png") });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "08_mobile_light_builder.png") });

    // 6. Portal Login Shells (/shop/login Light & /admin/login Dark) + /search Mobile
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/shop/login", { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "10_desktop_light_shop_login.png") });

    await page.goto("/admin/login", { waitUntil: "networkidle" });
    await page
      .getByLabel(/Switch to dark mode|Toggle color theme/i)
      .first()
      .click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "11_desktop_dark_admin_login.png") });
    await page
      .getByLabel(/Switch to light mode|Toggle color theme/i)
      .first()
      .click();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/search?q=Ryzen", { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "12_mobile_light_search.png") });

    expect(consoleErrors, `Unexpected console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
    expect(pageErrors, `Unexpected page errors: ${pageErrors.join(" | ")}`).toEqual([]);
  });

  test("Zero horizontal overflow across all 17 viewport widths and key portal routes", async ({
    page,
  }) => {
    for (const route of PORTAL_QA_ROUTES) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.evaluate(() => document.fonts.ready);

      for (const vp of ALL_PHASE6_WIDTHS) {
        await page.setViewportSize(vp);
        await page.waitForTimeout(25);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(
          overflow,
          `Horizontal overflow on route ${route} at ${vp.width}x${vp.height}: +${overflow}px`,
        ).toBeLessThanOrEqual(1);
      }
    }
  });

  test("WCAG 2.2 AA accessibility compliance across all portal routes in Light and Dark themes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    for (const route of PORTAL_QA_ROUTES) {
      await page.goto(route, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);

      const lightResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();
      const lightSevere = lightResults.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      );
      expect(
        lightSevere,
        `Light mode WCAG severe violations on ${route}: ${JSON.stringify(
          lightSevere.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`),
        )}`,
      ).toEqual([]);

      await page
        .getByLabel(/Switch to dark mode|Toggle color theme/i)
        .first()
        .click();
      await page.waitForTimeout(100);

      const darkResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();
      const darkSevere = darkResults.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      );
      expect(
        darkSevere,
        `Dark mode WCAG severe violations on ${route}: ${JSON.stringify(
          darkSevere.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`),
        )}`,
      ).toEqual([]);

      // Restore light theme for determinism
      await page
        .getByLabel(/Switch to light mode|Toggle color theme/i)
        .first()
        .click();
    }
  });
});
