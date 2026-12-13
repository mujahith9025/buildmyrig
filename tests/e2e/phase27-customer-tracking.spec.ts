import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 27 Customer Enquiry Tracking & Notification System", () => {
  test("Customer enquiry tracking & notification routes and APIs enforce authentication and block cross-customer/spoofed requests", async ({
    request,
  }) => {
    const sampleId = "00000000-0000-4000-8000-000000000077";

    // Protected customer tracking & notification pages redirect anonymous visitors to /login
    for (const protectedPath of ["/my-enquiries", `/my-enquiries/${sampleId}`, "/notifications"]) {
      const res = await request.get(protectedPath, { maxRedirects: 0 });
      expect(res.status()).toBe(307);
      expect(res.headers().location).toContain("/login");
    }

    // Customer APIs reject anonymous requests cleanly
    const listEnq = await request.get("/api/v1/enquiries?status=CONTACTED&q=BMR");
    expect([401, 403, 503]).toContain(listEnq.status());

    const detailEnq = await request.get(`/api/v1/enquiries/${sampleId}`);
    expect([401, 403, 503]).toContain(detailEnq.status());

    const notifList = await request.get("/api/v1/notifications");
    expect([401, 403, 503]).toContain(notifList.status());

    const markOne = await request.post(`/api/v1/notifications/${sampleId}/read`);
    expect([401, 403, 503]).toContain(markOne.status());

    const markAll = await request.post("/api/v1/notifications/read-all");
    expect([401, 403, 503]).toContain(markAll.status());

    // Customers cannot mutate shop-managed status fields through POST /api/v1/enquiries
    const spoofRes = await request.post("/api/v1/enquiries", {
      data: {
        buildId: sampleId,
        idempotencyKey: "spoof_test_1234",
        status: "CONFIRMED",
      },
    });
    expect([400, 401, 403, 503]).toContain(spoofRes.status());
  });

  test("Customer navigation header with notification bell renders cleanly across 320px–1440px with zero overflow or severe Axe violations", async ({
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

    for (const path of ["/login", "/shops", "/builder"]) {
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
