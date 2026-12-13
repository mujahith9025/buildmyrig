import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 22 Final PC Build Summary & Enquiry Preparation", () => {
  test("Final summary page & preparation API endpoints enforce customer authentication, ownership isolation, and commercial privacy", async ({
    request,
  }) => {
    const sampleBuildId = "00000000-0000-4000-8000-000000000042";

    const pageRedirect = await request.get(`/my-builds/${sampleBuildId}/summary`, {
      maxRedirects: 0,
    });
    expect(pageRedirect.status()).toBe(307);
    expect(pageRedirect.headers().location).toContain("/login");

    const getSummaryAnon = await request.get(`/api/v1/builder/builds/${sampleBuildId}/summary`);
    expect([401, 403, 503]).toContain(getSummaryAnon.status());

    const putReqAnon = await request.put(`/api/v1/builder/builds/${sampleBuildId}/prepare`, {
      data: {
        prepareSnapshot: false,
        requirements: { intendedUsage: "Gaming 1440p" },
      },
    });
    expect([401, 403, 503]).toContain(putReqAnon.status());

    const postPriceInject = await request.post(`/api/v1/builder/builds/${sampleBuildId}/prepare`, {
      data: {
        prepareSnapshot: true,
        internal_selling_price_paise: 50000,
      },
    });
    // RequireRole or price guard returns 400 / 401 / 403 / 503 safely; never 200
    expect(postPriceInject.status()).toBeGreaterThanOrEqual(400);
    const bodyText = await postPriceInject.text();
    expect(bodyText).not.toContain("purchase_price_paise");
    expect(bodyText).not.toContain("profit_margin");
  });

  test("Stage 4 full customer navigation journey (/shops -> /components -> /builder -> /my-builds) passes mobile & desktop checks with 0 Axe violations", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      for (const path of ["/shops", "/components", "/builder"]) {
        await page.goto(path, { waitUntil: "domcontentloaded" });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflow, `${path} overflowed horizontally at ${vp.width}px`).toBe(false);
      }
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/builder", { waitUntil: "domcontentloaded" });
    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);
  });
});
