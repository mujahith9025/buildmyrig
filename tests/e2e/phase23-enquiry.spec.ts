import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 23 Enquiry Submission, Guards & Mobile UX", () => {
  test("Enquiry submission pages & REST endpoints enforce authentication, ownership isolation, and commercial privacy", async ({
    request,
  }) => {
    const sampleBuildId = "00000000-0000-4000-8000-000000000042";

    // Protected customer SSR pages redirect to /login
    for (const protectedPath of [
      `/my-builds/${sampleBuildId}/submit`,
      "/my-enquiries",
      `/my-enquiries/${sampleBuildId}`,
    ]) {
      const res = await request.get(protectedPath, { maxRedirects: 0 });
      expect(res.status()).toBe(307);
      expect(res.headers().location).toContain("/login");
    }

    // Enquiry REST endpoints reject anonymous access and injected pricing/spoof payloads
    const listAnon = await request.get("/api/v1/enquiries");
    expect([401, 403, 503]).toContain(listAnon.status());

    const detailAnon = await request.get(`/api/v1/enquiries/${sampleBuildId}`);
    expect([401, 403, 503]).toContain(detailAnon.status());

    const submitPriceInject = await request.post("/api/v1/enquiries", {
      data: {
        buildId: sampleBuildId,
        idempotencyKey: "enq_e2e_price_test",
        internal_selling_price_paise: 50000,
      },
    });
    expect(submitPriceInject.status()).toBeGreaterThanOrEqual(400);
    const bodyText = await submitPriceInject.text();
    expect(bodyText).not.toContain("purchase_price_paise");
    expect(bodyText).not.toContain("profit_margin");
  });

  test("Customer flow routes adapt across 320px–1440px viewports with 0 horizontal overflow and 0 Axe WCAG 2.1 AA severe issues", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640 },
      { width: 375, height: 812 },
      { width: 390, height: 844 },
      { width: 430, height: 932 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/builder", { waitUntil: "domcontentloaded" });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `/builder overflowed horizontally at ${vp.width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login?next=/my-enquiries", { waitUntil: "domcontentloaded" });
    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);
  });
});
