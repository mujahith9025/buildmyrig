import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 34 Global Search, SEO, PWA & Web Performance", () => {
  test("Global search API enforces role permissions & caching headers and protected search pages redirect unauthenticated callers", async ({
    request,
  }) => {
    const pubSearch = await request.get("/api/v1/search?q=Ryzen&scope=COMPONENTS");
    expect(pubSearch.status()).toBe(200);
    expect(pubSearch.headers()["cache-control"]).toContain("public");

    // Anonymous user requesting private customer/admin scopes must be blocked
    const forbiddenBuilds = await request.get("/api/v1/search?q=rig&scope=BUILDS");
    expect(forbiddenBuilds.status()).toBe(403);

    const shopSearch = await request.get("/shop/search", { maxRedirects: 0 });
    expect(shopSearch.status()).toBe(307);
    expect(shopSearch.headers().location).toContain("/shop/login");

    const adminSearch = await request.get("/admin/search", { maxRedirects: 0 });
    expect(adminSearch.status()).toBe(307);
    expect(adminSearch.headers().location).toContain("/admin/login");
  });

  test("SEO endpoints (robots.txt, sitemap.xml, noindex headers) and PWA endpoints (manifest, sw.js, /offline) serve cleanly", async ({
    request,
    page,
  }) => {
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("Disallow: /admin");
    expect(robotsText).toContain("Disallow: /my-builds");

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    expect(await sitemapRes.text()).toContain("/shops");

    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    expect(await manifestRes.text()).toContain("BuildMyRig");

    const swRes = await request.get("/sw.js");
    expect(swRes.status()).toBe(200);

    const myBuildsRes = await request.get("/my-builds", { maxRedirects: 0 });
    expect(myBuildsRes.headers()["x-robots-tag"]).toContain("noindex");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/offline", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/currently offline/i)).toBeVisible();
  });

  test("/search renders across mobile/desktop viewports (320px–1440px) with 0 overflow, working GlobalSearchBar trigger, Core Web Vitals within target, and 0 severe Axe issues", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640 },
      { width: 360, height: 740 },
      { width: 375, height: 812 },
      { width: 390, height: 844 },
      { width: 414, height: 896 },
      { width: 430, height: 932 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/search?q=Ryzen", { waitUntil: "domcontentloaded" });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `/search overflowed at ${vp.width}px`).toBe(false);
    }

    // Measure browser Core Web Vitals & search dialog interaction responsiveness on mobile viewport
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "load" });

    const metrics = await page.evaluate(async () => {
      let cls = 0;
      let lcp = 0;
      const clsObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as Array<
          PerformanceEntry & { hadRecentInput?: boolean; value?: number }
        >) {
          if (!entry.hadRecentInput && entry.value) cls += entry.value;
        }
      });
      clsObserver.observe({ type: "layout-shift", buffered: true });

      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) lcp = last.startTime;
      });
      lcpObserver.observe({ type: "largest-contentful-paint", buffered: true });

      await new Promise((r) => setTimeout(r, 250));
      clsObserver.disconnect();
      lcpObserver.disconnect();

      const nav = performance.getEntriesByType("navigation")[0] as
        PerformanceNavigationTiming | undefined;
      return {
        cls,
        lcp,
        domInteractiveMs: nav ? Math.round(nav.domInteractive) : 0,
        loadMs: nav ? Math.round(nav.loadEventEnd) : 0,
      };
    });

    expect(metrics.cls).toBeLessThanOrEqual(0.1);
    expect(metrics.lcp).toBeLessThanOrEqual(2500);

    // Open Global Search Bar dialog and verify accessible input + zero severe Axe violations
    await page.getByRole("button", { name: /Open global search/i }).click();
    await expect(page.getByRole("heading", { name: /Global Search/i })).toBeVisible();

    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual(
      [],
    );
  });
});
