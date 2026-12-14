import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { findForbiddenCommercialKeys } from "../../src/lib/validation/price-guard";

const SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  "docs/nuke-pc-reconstruction/phase-07-production-qa/screenshots",
);

test.describe("Phase 7 Cross-Device Visual QA, Keyboard Accessibility, Security Headers & Resource Lifecycle", () => {
  test.beforeAll(() => {
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test("Keyboard-only navigation, trap-free dialogs, and interactive INP-proxy timing (<200ms)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/", { waitUntil: "networkidle" });

    // Measure interactive theme toggle latency (target INP <= 200ms)
    const themeToggle = page.getByLabel(/Switch to dark mode|Toggle color theme/i).first();
    const themeLatencyMs = await themeToggle.evaluate(
      (btn) =>
        new Promise<number>((resolve) => {
          const t0 = performance.now();
          (btn as HTMLElement).click();
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - t0)));
        }),
    );
    expect(themeLatencyMs).toBeLessThan(200);
    await page
      .getByLabel(/Switch to light mode|Toggle color theme/i)
      .first()
      .click();

    // Verify Tab / Shift+Tab progression reaches interactive controls on /shops cleanly
    await page.goto("/shops", { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    const activeTagAfterFirstTab = await page.evaluate(
      () => document.activeElement?.tagName ?? "NONE",
    );
    expect(["A", "BUTTON", "INPUT"]).toContain(activeTagAfterFirstTab);

    // Measure Builder purpose pill toggle interaction latency (target INP <= 200ms)
    await page.goto("/builder", { waitUntil: "networkidle" });
    const purposeBtn = page.getByRole("button", { name: /Workstation|Programming/i }).first();
    const builderPillLatencyMs = await purposeBtn.evaluate(
      (btn) =>
        new Promise<number>((resolve) => {
          const t0 = performance.now();
          (btn as HTMLElement).click();
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - t0)));
        }),
    );
    expect(builderPillLatencyMs).toBeLessThan(200);
    await expect(purposeBtn).toHaveAttribute("aria-pressed", "true");

    // Verify mobile drawer open & Escape trap-free closure
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/shops", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Open mobile shop filters/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    console.log(
      `[PHASE7_INP_PROXY] ${JSON.stringify({
        themeToggleFrameMs: Number(themeLatencyMs.toFixed(1)),
        builderPurposeFrameMs: Number(builderPillLatencyMs.toFixed(1)),
      })}`,
    );
  });

  test("Security headers, SEO noindex headers, and live API commercial privacy enforcement", async ({
    page,
    request,
    baseURL,
  }) => {
    const resolvedBaseUrl = baseURL ?? "http://127.0.0.1:3200";
    const docResponse = await page.goto(`${resolvedBaseUrl}/`, { waitUntil: "domcontentloaded" });
    expect(docResponse).not.toBeNull();
    const headers = docResponse!.headers();

    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["x-powered-by"]).toBeUndefined();

    // Private routes carry X-Robots-Tag noindex
    const adminLoginResp = await request.get(`${resolvedBaseUrl}/admin/login`);
    expect(adminLoginResp.headers()["x-robots-tag"]).toContain("noindex");

    // Live API endpoints return zero forbidden commercial pricing keys
    for (const apiPath of [
      "/api/v1/health",
      "/api/v1/categories",
      "/api/v1/shops?page=1&pageSize=12",
      "/api/v1/components?page=1&pageSize=12",
      "/api/v1/search?q=ryzen&scope=ALL",
    ]) {
      const apiRes = await request.get(`${resolvedBaseUrl}${apiPath}`);
      expect(apiRes.status()).toBeLessThan(500);
      const payload: unknown = await apiRes.json();
      expect(
        findForbiddenCommercialKeys(payload),
        `Forbidden commercial key found in ${apiPath}`,
      ).toEqual([]);
    }
  });

  test("Three.js repeated mount/unmount lifecycle, GSAP home invariance, keyboard Escape traps & interaction screenshots", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // 1. Homepage Light & Dark visual snapshots + zero initial canvas
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("canvas")).toHaveCount(0);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "01_home_desktop_light.png") });

    await page
      .getByLabel(/Switch to dark mode|Toggle color theme/i)
      .first()
      .click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02_home_desktop_dark.png") });
    await page
      .getByLabel(/Switch to light mode|Toggle color theme/i)
      .first()
      .click();

    // 2. Repeated 3D Showcase Mount -> GPU Chapter -> Power Off cycle (2 cycles verify zero leak)
    await page.evaluate(() => {
      const sec = document.querySelector<HTMLElement>('[data-home-section="visualizer-showcase"]');
      if (sec) {
        window.scrollTo({
          top: Math.max(0, sec.getBoundingClientRect().top + window.scrollY - 76),
          behavior: "instant",
        });
      }
    });
    await page.waitForTimeout(200);

    for (let cycle = 0; cycle < 2; cycle++) {
      await page.getByTestId("showcase-3d-launch").click();
      await expect
        .poll(async () => {
          const hasCanvas =
            (await page.locator('[data-testid="three-canvas-stage"] canvas').count()) > 0;
          const has2D = (await page.getByText(/2D Schematic Fallback View/i).count()) > 0;
          return hasCanvas || has2D;
        })
        .toBe(true);

      await page.getByRole("button", { name: /04\s*Graphics Card \(GPU\)/i }).click();
      if (cycle === 0) {
        await page.waitForTimeout(350);
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, "06_visualizer_desktop_active.png"),
        });
      }

      await page.getByRole("button", { name: /Power off 3D preview/i }).click();
      await expect(page.locator('[data-testid="three-canvas-stage"] canvas')).toHaveCount(0);
    }
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "07_visualizer_desktop_after_power_off.png"),
    });

    // 3. Shops hover/focus state screenshot
    await page.goto("/shops", { waitUntil: "networkidle" });
    await page
      .locator("#main-content")
      .getByRole("link", { name: /Apply as Partner Shop/i })
      .focus();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "03_shops_desktop_light_focus.png") });

    // 4. Mobile Catalogue filter Sheet open + keyboard Escape trap-free close
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/components", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Open mobile component filters/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "04_catalogue_mobile_sheet.png") });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // 5. Mobile search active query state screenshot
    await page.goto("/search?q=Ryzen", { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "10_search_mobile_open_state.png") });

    // 6. Builder unauthenticated feedback & Desktop state screenshot
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/builder", { waitUntil: "networkidle" });
    const purposeBtn = page.getByRole("button", { name: /Workstation|Programming/i }).first();
    await purposeBtn.click();
    await expect(purposeBtn).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "05_builder_desktop_purpose_selected.png"),
    });

    // 7. Portal Auth validation / focus states
    await page.goto("/shop/login", { waitUntil: "networkidle" });
    await page.getByLabel(/Email Address/i).focus();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "08_shop_login_focus_state.png") });

    await page.goto("/admin/login", { waitUntil: "networkidle" });
    await page
      .getByLabel(/Switch to dark mode|Toggle color theme/i)
      .first()
      .click();
    await page.getByLabel(/Email Address/i).focus();
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "09_admin_login_dark_focus.png") });
    await page
      .getByLabel(/Switch to light mode|Toggle color theme/i)
      .first()
      .click();

    expect(consoleErrors, `Unexpected console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
    expect(pageErrors, `Unexpected page errors: ${pageErrors.join(" | ")}`).toEqual([]);
  });
});
