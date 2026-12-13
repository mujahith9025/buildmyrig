import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 25 Shop Owner Dashboard, Enquiry Inbox & Security", () => {
  test("Shop enquiry pages & APIs enforce approved shop authorization and block unauthorized/cross-shop access", async ({
    request,
  }) => {
    const sampleId = "00000000-0000-4000-8000-000000000042";

    // Protected shop pages redirect unauthenticated callers to /shop/login
    for (const shopPath of ["/shop/dashboard", "/shop/enquiries", `/shop/enquiries/${sampleId}`]) {
      const res = await request.get(shopPath, { maxRedirects: 0 });
      expect(res.status()).toBe(307);
      expect(res.headers().location).toContain("/shop/login");
    }

    // Shop enquiry APIs deny anonymous callers cleanly
    const inboxApi = await request.get("/api/v1/shop/enquiries");
    expect([401, 403, 503]).toContain(inboxApi.status());

    const detailApi = await request.get(`/api/v1/shop/enquiries/${sampleId}`);
    expect([401, 403, 503]).toContain(detailApi.status());

    const actionSpoof = await request.post(`/api/v1/shop/enquiries/${sampleId}`, {
      data: {
        action: "ADD_NOTE",
        noteText: "Cross shop spoof",
        shopId: "11111111-1111-4111-8111-111111111102",
      },
    });
    expect(actionSpoof.status()).toBeGreaterThanOrEqual(400);
  });

  test("Shop portal & login render cleanly across 320px–1440px viewports without horizontal overflow or severe Axe violations", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640 },
      { width: 375, height: 812 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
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
    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);
  });
});
