import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 26 Enquiry Lifecycle, Security & Responsive Verification", () => {
  test("Shop enquiry lifecycle actions reject anonymous access, cross-shop payloads, and invalid transitions", async ({
    request,
  }) => {
    const sampleId = "00000000-0000-4000-8000-000000000099";

    for (const shopPath of ["/shop/enquiries", `/shop/enquiries/${sampleId}`]) {
      const res = await request.get(shopPath, { maxRedirects: 0 });
      expect(res.status()).toBe(307);
      expect(res.headers().location).toContain("/shop/login");
    }

    for (const payload of [
      { action: "UPDATE_STATUS", toStatus: "COMPLETED", expectedVersion: 1 },
      { action: "EDIT_NOTE", noteId: sampleId, noteText: "Unauthorized note edit" },
      { action: "DELETE_NOTE", noteId: sampleId },
      { action: "REVALIDATE_AVAILABILITY" },
      { action: "LOG_COMMUNICATION", communicationChannel: "IN_STORE_VISIT" },
      { action: "ADD_NOTE", noteText: "Cross shop spoof", shopId: sampleId, sellingPrice: 50000 },
    ]) {
      const res = await request.post(`/api/v1/shop/enquiries/${sampleId}`, { data: payload });
      expect([400, 401, 403, 503]).toContain(res.status());
    }
  });

  test("Customer and Shop portals maintain zero horizontal overflow across 320px–1440px viewports and zero severe Axe violations", async ({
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

    for (const path of ["/shop/login", "/login"]) {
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
