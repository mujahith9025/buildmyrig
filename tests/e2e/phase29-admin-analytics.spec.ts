import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 29 Advanced Super Admin Dashboard & Analytics", () => {
  test("Admin overview, analytics, shop performance, audit log pages & APIs enforce Super Admin authentication", async ({
    request,
  }) => {
    for (const adminPage of [
      "/admin/dashboard",
      "/admin/analytics",
      "/admin/shop-performance",
      "/admin/enquiries",
      "/admin/audit-logs",
    ]) {
      const res = await request.get(adminPage, { maxRedirects: 0 });
      expect(res.status()).toBe(307);
      expect(res.headers().location).toContain("/admin/login");
    }

    for (const adminApi of [
      "/api/v1/admin/overview",
      "/api/v1/admin/analytics",
      "/api/v1/admin/analytics/comprehensive?range=LAST_30_DAYS",
      "/api/v1/admin/analytics/export?type=PLATFORM_OVERVIEW",
      "/api/v1/admin/audit-logs?advanced=1",
    ]) {
      const res = await request.get(adminApi);
      expect([401, 403, 503]).toContain(res.status());
    }
  });

  test("Admin portal login renders cleanly across 320px–1440px viewports with zero horizontal overflow or severe Axe violations", async ({
    page,
  }) => {
    const viewports = [
      { width: 320, height: 640 },
      { width: 375, height: 812 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto("/admin/login", { waitUntil: "domcontentloaded" });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `/admin/login overflowed at ${vp.width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/admin/login", { waitUntil: "domcontentloaded" });
    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);
  });
});
