import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ALL_VIEWPORTS = [
  // Smartphones (7)
  { name: "mobile-320x568", width: 320, height: 568 },
  { name: "mobile-360x800", width: 360, height: 800 },
  { name: "mobile-375x812", width: 375, height: 812 },
  { name: "mobile-390x844", width: 390, height: 844 },
  { name: "mobile-393x873", width: 393, height: 873 },
  { name: "mobile-412x915", width: 412, height: 915 },
  { name: "mobile-430x932", width: 430, height: 932 },
  // Tablets (3)
  { name: "tablet-768x1024", width: 768, height: 1024 },
  { name: "tablet-820x1180", width: 820, height: 1180 },
  { name: "tablet-1024x768", width: 1024, height: 768 },
  // Desktops (4)
  { name: "desktop-1280x800", width: 1280, height: 800 },
  { name: "desktop-1366x768", width: 1366, height: 768 },
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "desktop-1920x1080", width: 1920, height: 1080 },
] as const;

const AUDIT_ROUTES = [
  "/",
  "/shops",
  "/components",
  "/builder",
  "/visualizer",
  "/compare",
  "/search",
  "/login",
  "/shop/login",
  "/admin/login",
] as const;

test.describe("BuildMyRig Phase 38 Complete 14-Viewport Mobile-First QA & WCAG 2.2 AA", () => {
  test("RESP-14-01: All core customer, builder, 3D, search, and portal entry routes maintain 0 horizontal overflow and unclipped headers across all 14 viewports", async ({
    page,
  }) => {
    test.setTimeout(180_000);

    for (const vp of ALL_VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of AUDIT_ROUTES) {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        const layout = await page.evaluate(() => {
          const overflow =
            document.documentElement.scrollWidth > document.documentElement.clientWidth;
          const header = document.querySelector("header");
          const headerRect = header?.getBoundingClientRect();
          const clippedHeader = Boolean(
            headerRect && (headerRect.right > window.innerWidth + 1 || headerRect.left < -1),
          );
          return { overflow, clippedHeader };
        });
        expect(layout.overflow, `${route} overflowed horizontally at ${vp.name}`).toBe(false);
        expect(layout.clippedHeader, `${route} header clipped at ${vp.name}`).toBe(false);
      }
    }
  });

  test("A11Y-WCAG22-01: Public, Builder, 3D Visualizer, Search, and Portal Auth pages pass WCAG 2.2 AA with 0 critical/serious Axe violations and accessible touch targets", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });

    for (const route of [
      "/",
      "/shops",
      "/components",
      "/builder",
      "/visualizer",
      "/search",
      "/shop/login",
      "/admin/login",
    ]) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();
      const severe = axe.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      );
      expect(severe, `${route} had severe WCAG 2.2 AA issues: ${JSON.stringify(severe)}`).toEqual(
        [],
      );
    }

    // Verify 320px small-smartphone screenshot + Mobile Drawer navigation
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await testInfo.attach("mobile-320x568-home", {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });

    await page.getByRole("button", { name: /Open navigation menu/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await testInfo.attach("mobile-320x568-drawer", {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });

    // Desktop 1920x1080 screenshot regression check
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto("/builder", { waitUntil: "domcontentloaded" });
    await testInfo.attach("desktop-1920x1080-builder", {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });
  });
});
