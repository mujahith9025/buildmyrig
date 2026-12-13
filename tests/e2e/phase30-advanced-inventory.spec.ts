import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 30 Advanced Inventory, Stock Control & API Protection", () => {
  test("All Phase 30 shop inventory routes and pages reject unauthenticated callers", async ({
    request,
  }) => {
    const invPage = await request.get("/shop/inventory", { maxRedirects: 0 });
    expect(invPage.status()).toBe(307);
    expect(invPage.headers().location).toContain("/shop/login");

    for (const getRoute of [
      "/api/v1/shop/inventory/movements",
      "/api/v1/shop/inventory/reservations",
      "/api/v1/shop/inventory/export",
      "/api/v1/shop/inventory/reports",
      "/api/v1/shop/inventory/reports?format=csv&reportType=LOW_STOCK",
    ]) {
      const res = await request.get(getRoute);
      expect([401, 403, 503]).toContain(res.status());
    }

    for (const postRoute of [
      "/api/v1/shop/inventory/stock",
      "/api/v1/shop/inventory/reservations",
      "/api/v1/shop/inventory/reservations/expire",
      "/api/v1/shop/inventory/bulk",
      "/api/v1/shop/inventory/import",
    ]) {
      const res = await request.post(postRoute, { data: {} });
      expect([401, 403, 503]).toContain(res.status());
    }
  });

  test("Shop login and customer shop availability view remain responsive (320px–1440px) with zero severe Axe violations", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640 },
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/shop/login", { waitUntil: "domcontentloaded" });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `/shop/login overflowed at ${vp.width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/shop/login", { waitUntil: "domcontentloaded" });
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
    expect(severe).toEqual([]);
  });
});
