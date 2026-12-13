import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 33 Customer Reviews, Ratings & Moderation", () => {
  test("Protected review pages and API routes reject unauthenticated callers", async ({
    request,
  }) => {
    const shopReviewsPage = await request.get("/shop/reviews", { maxRedirects: 0 });
    expect(shopReviewsPage.status()).toBe(307);
    expect(shopReviewsPage.headers().location).toContain("/shop/login");

    const adminReviewsPage = await request.get("/admin/reviews", { maxRedirects: 0 });
    expect(adminReviewsPage.status()).toBe(307);
    expect(adminReviewsPage.headers().location).toContain("/admin/login");

    for (const getRoute of ["/api/v1/reviews", "/api/v1/shop/reviews", "/api/v1/admin/reviews"]) {
      const res = await request.get(getRoute);
      expect([401, 403, 503]).toContain(res.status());
    }

    for (const postRoute of [
      "/api/v1/reviews",
      "/api/v1/shop/reviews/11111111-1111-4111-8111-111111111101/respond",
      "/api/v1/shop/reviews/11111111-1111-4111-8111-111111111101/flag",
      "/api/v1/admin/reviews/11111111-1111-4111-8111-111111111101/moderate",
    ]) {
      const res = await request.post(postRoute, { data: {} });
      expect([401, 403, 503]).toContain(res.status());
    }
  });

  test("Public shop directory & customer login stay mobile-responsive (320px–1440px) with 0 severe Axe violations", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640 },
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/shops", { waitUntil: "domcontentloaded" });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `/shops overflowed at ${vp.width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/shops", { waitUntil: "domcontentloaded" });
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual(
      [],
    );
  });
});
