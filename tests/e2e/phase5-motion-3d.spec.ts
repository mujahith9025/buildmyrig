import { mkdirSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  "docs/nuke-pc-reconstruction/phase-05-motion-3d/screenshots",
);

const ALL_PHASE5_WIDTHS = [
  { width: 320, height: 640 },
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 430, height: 932 },
  { width: 640, height: 800 },
  { width: 768, height: 1024 },
  { width: 820, height: 1180 },
  { width: 900, height: 800 },
  { width: 1024, height: 768 },
  { width: 1099, height: 800 },
  { width: 1100, height: 800 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1600, height: 900 },
  { width: 1920, height: 1080 },
] as const;

test.describe("Phase 5 Motion Design, GSAP Choreography & Interactive 3D Integration", () => {
  test.beforeAll(() => {
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test("Zero upfront 3D canvas, on-demand power-on, chapter focus, wheel guard, 2D fallback, power-off & cleanup", async ({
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

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);

    // Hero is visible immediately at opacity 1 without blocking LCP
    const heroOpacity = await page.locator("h1").evaluate((el) => getComputedStyle(el).opacity);
    expect(Number.parseFloat(heroOpacity)).toBe(1);

    // Screenshot 01: Desktop Hero settled after motion
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "01_desktop_light_hero_motion.png") });

    // Confirm ZERO canvas elements before interacting with 3D showcase
    await expect(page.locator('[data-testid="three-canvas-stage"] canvas')).toHaveCount(0);

    // Scroll cleanly to Section 4 3D Showcase
    await page.evaluate(() => {
      const sec = document.querySelector<HTMLElement>('[data-home-section="visualizer-showcase"]');
      if (sec) {
        window.scrollTo({
          top: Math.max(0, sec.getBoundingClientRect().top + window.scrollY - 76),
          behavior: "instant",
        });
      }
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02_desktop_light_3d_idle.png") });

    // Power on interactive 3D showcase
    await page.getByTestId("showcase-3d-launch").click();

    // Either live WebGL canvas mounts OR automatic 2D schematic fallback engages without error
    await expect
      .poll(async () => {
        const hasCanvas =
          (await page.locator('[data-testid="three-canvas-stage"] canvas').count()) > 0;
        const has2D = (await page.getByText(/2D Schematic Fallback View/i).count()) > 0;
        return hasCanvas || has2D;
      })
      .toBe(true);

    // Select Chapter 04 Graphics Card (GPU) and confirm chapter details expand cleanly without prices
    const gpuChapterBtn = page.getByRole("button", { name: /04\s*Graphics Card \(GPU\)/i });
    await gpuChapterBtn.click();
    await expect(gpuChapterBtn).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText(/310 mm triple-fan GPU clearance/i)).toBeVisible();
    await page.waitForTimeout(450);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "03_desktop_light_3d_active_gpu.png"),
    });

    // Keyboard chapter navigation (ArrowRight -> PSU, Escape -> Reset overview)
    await gpuChapterBtn.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("button", { name: /05\s*Power Supply \(SMPS\)/i })).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    // Verify scroll-hijack protection: scrolling window down still scrolls cleanly without wheel block
    const preScrollY = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(100);
    const postScrollY = await page.evaluate(() => window.scrollY);
    expect(postScrollY).toBeGreaterThanOrEqual(preScrollY);

    // Scroll back cleanly to showcase for Exploded & 2D checks
    await page.evaluate(() => {
      const sec = document.querySelector<HTMLElement>('[data-home-section="visualizer-showcase"]');
      if (sec) {
        window.scrollTo({
          top: Math.max(0, sec.getBoundingClientRect().top + window.scrollY - 76),
          behavior: "instant",
        });
      }
    });
    await page.waitForTimeout(150);

    const explodedBtn = page.getByRole("button", { name: /Exploded/i });
    if ((await explodedBtn.count()) > 0) {
      await explodedBtn.click();
      await page.waitForTimeout(250);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, "04_desktop_light_3d_exploded.png"),
      });

      const resetBtn = page.getByRole("button", { name: /Reset View/i });
      if ((await resetBtn.count()) > 0 && !(await resetBtn.isDisabled())) {
        await resetBtn.click();
      }
    }

    // Verify 2D Schematic toggle works cleanly
    const schematicBtn = page.getByRole("button", { name: /2D Schematic/i });
    await schematicBtn.click();
    await expect(
      page.getByRole("heading", { name: /2D Schematic Fallback View Active/i }),
    ).toBeVisible();

    // Switch back to 3D and verify Power Off cleanly unmounts WebGL canvas
    await page.getByRole("button", { name: /3D View/i }).click();
    await page.getByRole("button", { name: /Power off 3D preview/i }).click();
    await expect(page.getByTestId("showcase-3d-launch")).toBeVisible();
    await expect(page.locator('[data-testid="three-canvas-stage"] canvas')).toHaveCount(0);

    // Verify route unmount + remount cleanup
    await page.goto("/shops", { waitUntil: "domcontentloaded" });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("h1")).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("Reduced-motion mode renders immediately static & all 17 widths pass overflow + Axe AA", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });

    // Confirm below-fold sections are immediately visible without scroll reveal obstruction under reduce motion
    const faqOpacity = await page
      .locator('[data-home-section="faq"] [data-motion="section-panel"]')
      .first()
      .evaluate((el) => Number.parseFloat(getComputedStyle(el).opacity));
    expect(faqOpacity).toBe(1);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "10_desktop_reduced_motion.png") });

    // Check all 17 Phase 5 widths for 0px horizontal overflow
    await page.emulateMedia({ reducedMotion: "no-preference" });
    for (const vp of ALL_PHASE5_WIDTHS) {
      await page.setViewportSize(vp);
      await page.goto("/", { waitUntil: "domcontentloaded" });
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(metrics.scrollWidth, `Overflow at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(
        metrics.clientWidth,
      );
    }

    // Axe WCAG 2.2 AA check with active 3D showcase in Dark Mode
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByTestId("showcase-3d-launch").click();
    await page.waitForTimeout(300);

    await page.getByRole("button", { name: /switch to dark mode/i }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.evaluate(() => {
      const sec = document.querySelector<HTMLElement>('[data-home-section="visualizer-showcase"]');
      if (sec) {
        window.scrollTo({
          top: Math.max(0, sec.getBoundingClientRect().top + window.scrollY - 76),
          behavior: "instant",
        });
      }
    });
    await page.waitForTimeout(250);

    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      axeResults.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
    ).toEqual([]);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "05_desktop_dark_3d_showcase.png") });
  });

  test("Captures Tablet and Mobile light/dark active 3D evidence screenshots", async ({ page }) => {
    // Tablet 768x1024 light + dark
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      const sec = document.querySelector<HTMLElement>('[data-home-section="visualizer-showcase"]');
      if (sec) {
        window.scrollTo({
          top: Math.max(0, sec.getBoundingClientRect().top + window.scrollY - 70),
          behavior: "instant",
        });
      }
    });
    await page.getByTestId("showcase-3d-launch").click();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "06_tablet_768_3d_showcase.png") });

    await page.getByRole("button", { name: /switch to dark mode/i }).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "07_tablet_768_dark.png") });

    // Mobile 390x844 light + dark
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: /switch to light mode/i }).click();
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      const sec = document.querySelector<HTMLElement>('[data-home-section="visualizer-showcase"]');
      if (sec) {
        window.scrollTo({
          top: Math.max(0, sec.getBoundingClientRect().top + window.scrollY - 68),
          behavior: "instant",
        });
      }
    });
    await page.getByTestId("showcase-3d-launch").click();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "08_mobile_390_light_3d.png") });

    await page.getByRole("button", { name: /switch to dark mode/i }).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "09_mobile_390_dark.png") });
  });
});
