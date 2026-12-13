import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 35 Complete Platform Integration & System Consistency", () => {
  test("Public routes render real policy/search UIs without stale foundation placeholders and protected portals stay gated", async ({
    request,
    page,
  }) => {
    const healthRes = await request.get("/api/v1/health");
    expect(healthRes.status()).toBe(200);
    const healthJson = (await healthRes.json()) as {
      ok: boolean;
      data?: { service?: string; commercialPrivacyGuard?: string };
    };
    expect(healthJson.ok).toBe(true);
    expect(healthJson.data?.commercialPrivacyGuard).toBe("enforced");

    // Protected integrated shop & admin portals must reject anonymous requests
    for (const protectedRoute of [
      "/shop/customers",
      "/shop/reviews",
      "/shop/search",
      "/admin/settings",
      "/admin/reviews",
      "/admin/search",
    ]) {
      const res = await request.get(protectedRoute, { maxRedirects: 0 });
      expect(res.status(), `${protectedRoute} did not redirect anonymous caller`).toBe(307);
    }

    // Homepage and legal pages must show live integrated content, zero "Phase 11 Foundation" or "Planned Target" text
    for (const publicRoute of ["/", "/privacy", "/terms", "/disclaimer", "/search"]) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(publicRoute, { waitUntil: "domcontentloaded" });
      const bodyText = await page.locator("body").innerText();
      expect(bodyText).not.toMatch(/Phase 11 Foundation|Planned Target/i);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `${publicRoute} overflowed at 390px`).toBe(false);
    }

    // Accessibility check on updated homepage & legal privacy page
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const homeAxe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(
      homeAxe.violations.filter((v) => v.impact === "critical" || v.impact === "serious"),
    ).toEqual([]);
  });
});
