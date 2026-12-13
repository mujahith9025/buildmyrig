import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 24 WhatsApp Handoff Endpoints, Guards & Responsive UI", () => {
  test("WhatsApp API endpoint rejects anonymous callers, client spoofed numbers, and commercial fields", async ({
    request,
  }) => {
    const sampleId = "00000000-0000-4000-8000-000000000042";

    const getRes = await request.get(`/api/v1/enquiries/${sampleId}/whatsapp`);
    expect([401, 403, 503]).toContain(getRes.status());

    const postSpoofRes = await request.post(`/api/v1/enquiries/${sampleId}/whatsapp`, {
      data: {
        event: "CLICKED_OPEN",
        whatsappNumber: "+919999999999",
      },
    });
    expect(postSpoofRes.status()).toBeGreaterThanOrEqual(400);

    const postPriceRes = await request.post(`/api/v1/enquiries/${sampleId}/whatsapp`, {
      data: {
        event: "CLICKED_OPEN",
        internal_selling_price_paise: 10000,
      },
    });
    expect(postPriceRes.status()).toBeGreaterThanOrEqual(400);
    const bodyText = await postPriceRes.text();
    expect(bodyText).not.toContain("purchase_price_paise");
    expect(bodyText).not.toContain("profit_margin");
  });

  test("Customer enquiry & shop handoff routes remain overflow-free across mobile/desktop and pass WCAG 2.1 AA", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      for (const path of ["/shops", "/builder", "/login?next=/my-enquiries"]) {
        await page.goto(path, { waitUntil: "domcontentloaded" });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflow, `${path} overflowed at ${vp.width}px`).toBe(false);
      }
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/shops", { waitUntil: "domcontentloaded" });
    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);
  });
});
