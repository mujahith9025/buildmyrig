import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 28 Follow-Ups, Reports, Admin Analytics & Security", () => {
  test("Follow-up, shop report, CSV export, and Super Admin analytics routes/APIs enforce authorization", async ({
    request,
  }) => {
    const sampleId = "00000000-0000-4000-8000-000000000088";

    // Protected Shop routes redirect unauthenticated callers cleanly
    for (const shopPath of ["/shop/follow-ups", "/shop/reports"]) {
      const res = await request.get(shopPath, { maxRedirects: 0 });
      expect(res.status()).toBe(307);
      expect(res.headers().location).toContain("/shop/login");
    }

    // Protected Super Admin analytics/monitoring routes redirect unauthenticated callers cleanly
    for (const adminPath of ["/admin/analytics", "/admin/enquiries"]) {
      const res = await request.get(adminPath, { maxRedirects: 0 });
      expect(res.status()).toBe(307);
      expect(res.headers().location).toContain("/admin/login");
    }

    // Protected APIs reject unauthenticated callers cleanly
    for (const apiPath of [
      "/api/v1/shop/follow-ups",
      "/api/v1/shop/reports",
      "/api/v1/shop/reports/export",
      "/api/v1/admin/analytics",
    ]) {
      const res = await request.get(apiPath);
      expect([401, 403, 503]).toContain(res.status());
    }

    const createRes = await request.post("/api/v1/shop/follow-ups", {
      data: {
        enquiryId: sampleId,
        followUpType: "CALL_CUSTOMER",
        scheduledFor: "2026-12-20T10:00:00.000Z",
        shopId: "11111111-1111-4111-8111-111111111102",
      },
    });
    expect([400, 401, 403, 503]).toContain(createRes.status());

    const actRes = await request.post(`/api/v1/shop/follow-ups/${sampleId}`, {
      data: { action: "COMPLETE" },
    });
    expect([401, 403, 503]).toContain(actRes.status());

    const syncRes = await request.post("/api/v1/shop/reminders/sync");
    expect([401, 403, 503]).toContain(syncRes.status());
  });

  test("Shop & Admin entry portals pass responsive overflow checks (320px–1440px) and Axe WCAG 2.1 AA", async ({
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

    for (const path of ["/shop/login", "/admin/login"]) {
      for (const vp of viewports) {
        await page.setViewportSize(vp);
        await page.goto(path, { waitUntil: "domcontentloaded" });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflow, `${path} overflowed at ${vp.width}px`).toBe(false);
      }

      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const severe = axeResults.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      );
      expect(severe).toEqual([]);
    }
  });
});
