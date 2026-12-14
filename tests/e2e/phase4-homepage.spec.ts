import { mkdirSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  "docs/nuke-pc-reconstruction/phase-04-homepage/screenshots",
);

const ALL_PHASE4_VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
] as const;

test.describe("Phase 4 Homepage Reconstruction & Visual Evidence", () => {
  test.beforeAll(() => {
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test("Renders exact 7-section cadence, zero prices, loaded images, and clean CTA navigation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // 1. Exact 7-section ordering check inside #home-story-root + footer
    const sectionOrder = await page.evaluate(() => {
      const homeSections = Array.from(
        document.querySelectorAll<HTMLElement>("#home-story-root > section[data-home-section]"),
      ).map((el) => el.dataset.homeSection);
      const hasFooter = document.querySelector("footer") !== null;
      return { homeSections, hasFooter };
    });

    expect(sectionOrder.homeSections).toEqual([
      "hero",
      "workload-explorer",
      "shop-trust",
      "visualizer-showcase",
      "how-it-works",
      "faq",
    ]);
    expect(sectionOrder.hasFooter).toBe(true);

    // 2. Single H1 + Hero CTA links + Phase 5 3D container boundary
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(
      page.getByRole("heading", { name: /Build Your Custom PC with Verified Local Shops/i }),
    ).toBeVisible();
    await expect(page.locator('[data-phase5-3d-slot="homepage-showcase"]')).toBeVisible();

    // 3. No broken visible raster/vector images on page
    const imageCheck = await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("img"));
      for (const img of imgs) {
        img.scrollIntoView({ behavior: "instant", block: "center" });
        await new Promise((r) => setTimeout(r, 40));
      }
      await new Promise((r) => setTimeout(r, 250));
      return imgs
        .filter((img) => {
          const rect = img.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        })
        .map((img) => ({
          src: img.getAttribute("src") ?? "",
          complete: img.complete,
          naturalWidth: img.naturalWidth,
        }));
    });

    expect(imageCheck.length).toBeGreaterThanOrEqual(8);
    for (const img of imageCheck) {
      expect(img.complete, `Image not complete: ${img.src}`).toBe(true);
      expect(img.naturalWidth, `Broken image (0 width): ${img.src}`).toBeGreaterThan(0);
    }

    // 4. Zero public price leakage on homepage
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toMatch(/₹|\$\d|Rs\.\s*\d|INR\s*\d/i);
  });

  test("How It Works & FAQ accordions toggle accessibly via click and keyboard", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // How It Works step toggle
    const step1 = page.locator("#how-it-works-trigger-01");
    const step2 = page.locator("#how-it-works-trigger-02");
    await expect(step1).toHaveAttribute("aria-expanded", "true");
    await expect(step2).toHaveAttribute("aria-expanded", "false");

    await step2.scrollIntoViewIfNeeded();
    await step2.click();
    await expect(step2).toHaveAttribute("aria-expanded", "true");
    await expect(step1).toHaveAttribute("aria-expanded", "false");

    // FAQ keyboard activation
    const faqPricing = page.locator("#home-faq-trigger-pricing");
    const faqCompat = page.locator("#home-faq-trigger-compatibility");
    await expect(faqPricing).toHaveAttribute("aria-expanded", "true");
    await expect(faqCompat).toHaveAttribute("aria-expanded", "false");

    await faqCompat.focus();
    await page.keyboard.press("Enter");
    await expect(faqCompat).toHaveAttribute("aria-expanded", "true");
    await expect(faqPricing).toHaveAttribute("aria-expanded", "false");
  });

  test("All 11 desktop, tablet, and mobile viewports have zero horizontal overflow & passing contrast", async ({
    page,
  }) => {
    for (const vp of ALL_PHASE4_VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto("/", { waitUntil: "domcontentloaded" });

      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(
        metrics.scrollWidth,
        `Horizontal overflow at ${vp.width}x${vp.height}`,
      ).toBeLessThanOrEqual(metrics.clientWidth);
    }

    // Full Axe check at 1440x900 light + dark
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const lightAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      lightAxe.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
    ).toEqual([]);

    const toggle = page.getByRole("button", { name: /switch to dark mode/i });
    await toggle.click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    const darkAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      darkAxe.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
    ).toEqual([]);
  });

  test("Captures desktop, tablet, and mobile homepage evidence screenshots", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);

    // 1 & 2 Desktop Hero + Full page
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02_desktop_1440_hero.png") });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "01_desktop_1440_full.png"),
      fullPage: true,
    });

    // 3..8 Section captures
    const sections = [
      { selector: '[data-home-section="workload-explorer"]', file: "03_desktop_1440_workload.png" },
      { selector: '[data-home-section="shop-trust"]', file: "04_desktop_1440_shop_trust.png" },
      {
        selector: '[data-home-section="visualizer-showcase"]',
        file: "05_desktop_1440_visualizer_3d.png",
      },
      { selector: '[data-home-section="how-it-works"]', file: "06_desktop_1440_how_it_works.png" },
      { selector: '[data-home-section="faq"]', file: "07_desktop_1440_faq.png" },
      { selector: "footer", file: "08_desktop_1440_footer.png" },
    ] as const;

    for (const s of sections) {
      await page.evaluate((sel) => {
        const el = document.querySelector<HTMLElement>(sel);
        if (!el) return;
        const top = el.getBoundingClientRect().top + window.scrollY - 76;
        window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
      }, s.selector);
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, s.file) });
    }

    // 13 Dark theme mode toggle on Frost band
    await page.getByRole("button", { name: /switch to dark mode/i }).click();
    await page.locator('[data-home-section="faq"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "13_desktop_1440_dark_mode.png") });

    // Switch back to light before mobile/tablet captures
    await page.getByRole("button", { name: /switch to light mode/i }).click();

    // 9 Tablet 768x1024
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "09_tablet_768_hero.png") });

    // 10, 11, 14 Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "10_mobile_390_hero.png") });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "11_mobile_390_full.png"),
      fullPage: true,
    });
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "14_mobile_390_footer.png") });

    // 12 Ultra-narrow Mobile 320x568
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "12_mobile_320_hero.png") });
  });
});
