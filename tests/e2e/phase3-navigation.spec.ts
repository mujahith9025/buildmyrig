import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  "docs/nuke-pc-reconstruction/phase-03-navigation/screenshots",
);

const MOBILE_VIEWPORTS = [
  { name: "320x568", width: 320, height: 568 },
  { name: "360x640", width: 360, height: 640 },
  { name: "375x667", width: 375, height: 667 },
  { name: "390x844", width: 390, height: 844 },
  { name: "414x896", width: 414, height: 896 },
  { name: "430x932", width: 430, height: 932 },
] as const;

const TABLET_VIEWPORTS = [
  { name: "640x800", width: 640, height: 800 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "820x1180", width: 820, height: 1180 },
  { name: "900x1100", width: 900, height: 1100 },
  { name: "1024x768", width: 1024, height: 768 },
  { name: "1099x900", width: 1099, height: 900 },
] as const;

const DESKTOP_VIEWPORTS = [
  { name: "1100x800", width: 1100, height: 800 },
  { name: "1280x800", width: 1280, height: 800 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1600x900", width: 1600, height: 900 },
  { name: "1920x1080", width: 1920, height: 1080 },
] as const;

test.describe("Phase 3: Navigation Shell, Desktop Floating Pill, Mobile Dock & Tablet Parity", () => {
  test("Verifies 17 viewports, 639->640 and 1099->1100 transitions, DEF-01/DEF-02 fixes, and zero overflow", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto("/", { waitUntil: "networkidle" });

    // Mobile (<640px): Bottom dock visible, drawer trigger >=44px visible, desktop pill hidden
    for (const vp of MOBILE_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const metrics = await page.evaluate(() => {
        const overflow =
          document.documentElement.scrollWidth > document.documentElement.clientWidth;
        const desktopPill = document.querySelector("nav[aria-label='Primary customer navigation']");
        const mobileDock = document.querySelector("nav[aria-label='Bottom customer navigation']");
        const menuBtn = document.querySelector<HTMLElement>(
          "button[aria-label='Open navigation menu']",
        );
        const buildNowDock = mobileDock?.querySelector<HTMLElement>("a[href='/builder']");
        const menuRect = menuBtn?.getBoundingClientRect();
        const dockRect = buildNowDock?.getBoundingClientRect();
        return {
          overflow,
          desktopVisible: desktopPill ? getComputedStyle(desktopPill).display !== "none" : false,
          dockVisible: mobileDock
            ? getComputedStyle(mobileDock.parentElement!.parentElement!).display !== "none"
            : false,
          menuHeight: menuRect?.height ?? 0,
          menuWidth: menuRect?.width ?? 0,
          dockBuildHeight: dockRect?.height ?? 0,
          dockBuildBottomClipped: dockRect ? dockRect.bottom > window.innerHeight + 1 : true,
        };
      });

      expect(metrics.overflow, `Mobile overflow at ${vp.name}`).toBe(false);
      expect(metrics.desktopVisible, `Desktop pill must be hidden at ${vp.name}`).toBe(false);
      expect(metrics.dockVisible, `Mobile dock must be visible at ${vp.name}`).toBe(true);
      expect(metrics.menuHeight, `DEF-02 menu trigger >=44px at ${vp.name}`).toBeGreaterThanOrEqual(
        44,
      );
      expect(metrics.menuWidth, `DEF-02 menu trigger >=44px at ${vp.name}`).toBeGreaterThanOrEqual(
        44,
      );
      expect(metrics.dockBuildHeight).toBeGreaterThanOrEqual(44);
      expect(metrics.dockBuildBottomClipped).toBe(false);
    }

    // Exact transition 639 -> 640: mobile dock switches cleanly off into tablet header + drawer
    await page.setViewportSize({ width: 639, height: 800 });
    await expect(page.locator("nav[aria-label='Bottom customer navigation']")).toBeVisible();
    await page.setViewportSize({ width: 640, height: 800 });
    await expect(page.locator("nav[aria-label='Bottom customer navigation']")).toBeHidden();
    await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeVisible();

    // Tablet (640px-1099px): Dedicated tablet bar + Build Now pill + >=44px drawer trigger
    for (const vp of TABLET_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const metrics = await page.evaluate(() => {
        const overflow =
          document.documentElement.scrollWidth > document.documentElement.clientWidth;
        const desktopPill = document.querySelector("nav[aria-label='Primary customer navigation']");
        const menuBtn = document.querySelector<HTMLElement>(
          "button[aria-label='Open navigation menu']",
        );
        const headerBuildNow = document.querySelector<HTMLElement>("header a[href='/builder']");
        const menuRect = menuBtn?.getBoundingClientRect();
        return {
          overflow,
          desktopVisible: desktopPill ? getComputedStyle(desktopPill).display !== "none" : false,
          menuHeight: menuRect?.height ?? 0,
          menuWidth: menuRect?.width ?? 0,
          tabletBuildVisible: headerBuildNow
            ? getComputedStyle(headerBuildNow).display !== "none"
            : false,
        };
      });

      expect(metrics.overflow, `Tablet overflow at ${vp.name}`).toBe(false);
      expect(metrics.desktopVisible).toBe(false);
      expect(
        metrics.menuHeight,
        `DEF-01/DEF-02 tablet trigger >=44px at ${vp.name}`,
      ).toBeGreaterThanOrEqual(44);
      expect(
        metrics.menuWidth,
        `DEF-01/DEF-02 tablet trigger >=44px at ${vp.name}`,
      ).toBeGreaterThanOrEqual(44);
      expect(metrics.tabletBuildVisible, `Tablet Build Now CTA at ${vp.name}`).toBe(true);
    }

    // Exact transition 1099 -> 1100: tablet drawer collapses smoothly into desktop floating pill bar
    await page.setViewportSize({ width: 1099, height: 900 });
    await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeVisible();
    await expect(page.locator("nav[aria-label='Primary customer navigation']")).toBeHidden();

    await page.setViewportSize({ width: 1100, height: 800 });
    await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeHidden();
    await expect(page.locator("nav[aria-label='Primary customer navigation']")).toBeVisible();

    // Desktop (>=1100px): Floating center pill visible, no clipped links, SVG brand image loaded
    for (const vp of DESKTOP_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const metrics = await page.evaluate(() => {
        const overflow =
          document.documentElement.scrollWidth > document.documentElement.clientWidth;
        const nav = document.querySelector<HTMLElement>(
          "nav[aria-label='Primary customer navigation']",
        );
        const navRect = nav?.getBoundingClientRect();
        const headerImgs = Array.from(
          document.querySelectorAll<HTMLImageElement>("header img"),
        ).filter((img) => getComputedStyle(img).display !== "none");
        const svgHealthy = headerImgs.some((img) => img.complete && img.naturalWidth > 0);
        return {
          overflow,
          navVisible: Boolean(navRect && navRect.width > 0 && navRect.height > 0),
          navClipped: Boolean(navRect && (navRect.right > window.innerWidth || navRect.left < 0)),
          svgHealthy,
        };
      });

      expect(metrics.overflow, `Desktop overflow at ${vp.name}`).toBe(false);
      expect(metrics.navVisible).toBe(true);
      expect(metrics.navClipped).toBe(false);
      expect(metrics.svgHealthy, `Header SVG wordmark loaded at ${vp.name}`).toBe(true);
    }
  });

  test("Tablet drawer parity, keyboard Escape + focus return, active states, role boundaries, and + BUILD NOW routing", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/", { waitUntil: "networkidle" });

    // Open tablet drawer, confirm Escape returns focus to trigger cleanly
    const trigger = page.getByRole("button", { name: "Open navigation menu" });
    await trigger.focus();
    await trigger.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(
      dialog.locator("nav[aria-label='Tablet and mobile drawer navigation'] a"),
    ).toHaveCount(11);

    // Role security invariant: no private /admin or /shop/dashboard routes exposed in customer nav
    const navHrefs = await page.evaluate(() => {
      return Array.from(document.querySelectorAll("header a, [role='dialog'] a"))
        .map((a) => a.getAttribute("href") ?? "")
        .filter(Boolean);
    });
    for (const href of navHrefs) {
      expect(href.startsWith("/admin")).toBe(false);
      expect(href.startsWith("/shop/dashboard")).toBe(false);
      expect(href.startsWith("/shop/enquiries")).toBe(false);
      expect(href.startsWith("/shop/inventory")).toBe(false);
    }

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    // Open again, navigate to /shops via drawer, confirm drawer auto-closes & active state highlights
    await trigger.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("link", { name: "Shops" }).click();
    await expect(page).toHaveURL(/\/shops$/);
    await expect(dialog).toBeHidden();

    // Test active state in mobile dock on /shops, then + BUILD NOW routing to /builder without stacked bottom docks
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileDock = page.locator("nav[aria-label='Bottom customer navigation']");
    await expect(mobileDock.getByRole("link", { name: "Shops" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const dockBuildNow = mobileDock.getByRole("link", { name: /Build Now/i });
    await dockBuildNow.click();
    await expect(page).toHaveURL(/\/builder$/);
    await expect(mobileDock).toBeHidden();
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.locator("header a[href='/builder']")).toHaveAttribute("aria-current", "page");

    // Verify sticky header scroll behavior preserves visibility without horizontal overflow
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => window.scrollTo(0, 320));
    await page.waitForTimeout(150);
    const headerTop = await page.locator("header").evaluate((el) => el.getBoundingClientRect().top);
    expect(headerTop).toBe(0);
    await expect(
      page.locator("nav[aria-label='Primary customer navigation'] a[href='/shops']"),
    ).toBeVisible();
  });

  test("Captures Light & Dark theme screenshots across Desktop, Tablet, Drawer & Mobile Dock and passes Axe AA", async ({
    page,
  }) => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

    // 1. Desktop 1440x900 Light + Dark
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-1440x900-light.png"),
      fullPage: false,
    });
    const desktopLightAxe = await new AxeBuilder({ page })
      .include("header")
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(
      desktopLightAxe.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
    ).toEqual([]);

    await page.getByRole("button", { name: /switch to dark mode/i }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "desktop-1440x900-dark.png"),
      fullPage: false,
    });

    // 2. Tablet 768x1024 Dark + Open Drawer + Light
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "tablet-768x1024-dark.png"),
      fullPage: false,
    });
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "tablet-768x1024-drawer-open.png"),
      fullPage: false,
    });
    const drawerDarkAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(
      drawerDarkAxe.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
    ).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();

    await page.getByRole("button", { name: /switch to light mode/i }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "tablet-768x1024-light.png"),
      fullPage: false,
    });

    // 3. Mobile 390x844 Light + Mobile Dock + Dark
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "mobile-390x844-light.png"),
      fullPage: false,
    });
    await page
      .locator("nav[aria-label='Bottom customer navigation']")
      .locator("..")
      .locator("..")
      .screenshot({
        path: path.join(SCREENSHOT_DIR, "mobile-390x844-dock.png"),
      });
    const mobileLightAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(
      mobileLightAxe.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
    ).toEqual([]);

    await page.getByRole("button", { name: /switch to dark mode/i }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "mobile-390x844-dark.png"),
      fullPage: false,
    });
  });
});
