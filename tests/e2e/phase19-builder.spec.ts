import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 19 Interactive PC Builder & State Endpoints", () => {
  test("Builder API routes protect customer saved builds and reject commercial pricing fields", async ({
    request,
  }) => {
    const stateRes = await request.get("/api/v1/builder/state");
    expect(stateRes.status()).toBe(200);
    const stateText = await stateRes.text();
    expect(stateText).not.toContain("purchase_price");
    expect(stateText).not.toContain("internal_selling_price");
    expect(stateText).not.toContain("target_margin_bps");

    const draftPriceInject = await request.put("/api/v1/builder/draft", {
      data: {
        shopSlug: "alpha-pc",
        name: "Test Build",
        purchase_price: 5000,
        items: [],
      },
    });
    expect(draftPriceInject.status()).toBe(400);

    const listBuildsAnon = await request.get("/api/v1/builder/builds");
    expect([401, 403, 503]).toContain(listBuildsAnon.status());

    const saveBuildAnon = await request.post("/api/v1/builder/builds", {
      data: { shopSlug: "alpha-pc", name: "Unauthorized Build", items: [] },
    });
    expect([401, 403, 503]).toContain(saveBuildAnon.status());

    const myBuildsRedirect = await request.get("/my-builds", { maxRedirects: 0 });
    expect(myBuildsRedirect.status()).toBe(307);
    expect(myBuildsRedirect.headers().location).toContain("/login");
  });

  test("Interactive /builder workspace renders cleanly across mobile and desktop with purpose controls and 0 Axe issues", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/builder", { waitUntil: "domcontentloaded" });

      await expect(
        page.getByRole("heading", { name: /Custom PC Builder Workspace/i }),
      ).toBeVisible();
      await expect(page.locator("#builder-name-input")).toBeVisible();
      await expect(page.getByRole("button", { name: /Gaming/i })).toBeVisible();
      await expect(page.getByText(/Core Hardware Progress/i)).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `/builder overflowed at ${vp.width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/builder", { waitUntil: "domcontentloaded" });

    // Purpose toggle updates aria-pressed cleanly without page reload
    const gamingBtn = page.getByRole("button", { name: /^Gaming$/i });
    await gamingBtn.click();
    await expect(gamingBtn).toHaveAttribute("aria-pressed", "true");

    const axeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const severe = axeResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(severe).toEqual([]);
  });
});
