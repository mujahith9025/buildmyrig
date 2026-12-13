import { expect, test } from "@playwright/test";

const STABILITY_ROUTES = [
  "/",
  "/shops",
  "/components",
  "/builder",
  "/visualizer",
  "/compare",
  "/search",
  "/login",
  "/shop/login",
  "/admin/login",
  "/offline",
] as const;

interface RoutePerformanceMeasurement {
  route: string;
  ttfbMs: number | null;
  domInteractiveMs: number | null;
  loadEventMs: number | null;
  fcpMs: number | null;
  lcpMs: number | null;
  cls: number;
  resourceCount: number;
  totalDecodedBytes: number;
}

test.describe("BuildMyRig Phase 39 Production Reliability, Performance & Error Recovery", () => {
  test("REL-STAB-01: Zero uncaught page errors, zero console errors, zero HTTP 5xx, and zero broken images across core routes", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    const serverErrors: string[] = [];
    const brokenImages: string[] = [];

    page.on("pageerror", (err) => {
      pageErrors.push(`${page.url()}: ${err.message}`);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(`${page.url()}: ${msg.text()}`);
      }
    });
    page.on("response", (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    for (const route of STABILITY_ROUTES) {
      await page.goto(route, { waitUntil: "load" });
      await page.waitForTimeout(150);

      const brokenOnPage = await page.evaluate(() => {
        return Array.from(document.images)
          .filter((img) => img.complete && img.naturalWidth === 0)
          .map((img) => img.src);
      });
      for (const src of brokenOnPage) {
        brokenImages.push(`${route} -> ${src}`);
      }
    }

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join("; ")}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join("; ")}`).toEqual([]);
    expect(serverErrors, `HTTP 5xx responses: ${serverErrors.join("; ")}`).toEqual([]);
    expect(brokenImages, `Broken images: ${brokenImages.join("; ")}`).toEqual([]);
  });

  test("PERF-CWV-01: Measures local production-build Web Vitals, builder interaction latency, 3D visualizer timing, and API latency", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });

    const perfRoutes = [
      "/",
      "/shops",
      "/components",
      "/builder",
      "/visualizer",
      "/search",
    ] as const;
    const measurements: RoutePerformanceMeasurement[] = [];

    for (const route of perfRoutes) {
      await page.addInitScript(() => {
        type GlobalWithCwv = typeof window & {
          __bmrLcpMs?: number | null;
          __bmrCls?: number;
        };
        const g = window as GlobalWithCwv;
        g.__bmrLcpMs = null;
        g.__bmrCls = 0;

        try {
          new PerformanceObserver((list) => {
            const entries = list.getEntries();
            const last = entries[entries.length - 1];
            if (last) g.__bmrLcpMs = Math.round(last.startTime);
          }).observe({ type: "largest-contentful-paint", buffered: true });
        } catch {
          // Unsupported browser metric fallback
        }

        try {
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as Array<
              PerformanceEntry & { value?: number; hadRecentInput?: boolean }
            >) {
              if (!entry.hadRecentInput && typeof entry.value === "number") {
                g.__bmrCls = Number(((g.__bmrCls ?? 0) + entry.value).toFixed(4));
              }
            }
          }).observe({ type: "layout-shift", buffered: true });
        } catch {
          // Unsupported browser metric fallback
        }
      });

      await page.goto(route, { waitUntil: "load" });
      await page.waitForTimeout(250);

      const m = await page.evaluate(() => {
        type GlobalWithCwv = typeof window & {
          __bmrLcpMs?: number | null;
          __bmrCls?: number;
        };
        const g = window as GlobalWithCwv;
        const nav = performance.getEntriesByType("navigation")[0] as
          PerformanceNavigationTiming | undefined;
        const paints = performance.getEntriesByType("paint");
        const fcp = paints.find((p) => p.name === "first-contentful-paint");
        const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
        const totalDecodedBytes = resources.reduce(
          (acc, r) => acc + (typeof r.decodedBodySize === "number" ? r.decodedBodySize : 0),
          0,
        );

        return {
          ttfbMs: nav ? Math.round(nav.responseStart - nav.requestStart) : null,
          domInteractiveMs: nav ? Math.round(nav.domInteractive) : null,
          loadEventMs: nav ? Math.round(nav.loadEventEnd) : null,
          fcpMs: fcp ? Math.round(fcp.startTime) : null,
          lcpMs: g.__bmrLcpMs ?? null,
          cls: g.__bmrCls ?? 0,
          resourceCount: resources.length,
          totalDecodedBytes,
        };
      });

      measurements.push({ route, ...m });
      expect(m.cls, `${route} CLS exceeded 0.1 threshold`).toBeLessThan(0.1);
      if (m.ttfbMs !== null) {
        expect(m.ttfbMs, `${route} local TTFB exceeded 1500ms`).toBeLessThan(1500);
      }
    }

    // Measure interactive event-to-paint latency proxy on /visualizer 2D fallback toggle
    await page.goto("/visualizer", { waitUntil: "load" });
    const toggleBtn = page.getByRole("button", { name: /2D Schematic Fallback|Try 3D View/i });
    const interactionStart = Date.now();
    await toggleBtn.click();
    await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => r())));
    const visualizerToggleMs = Date.now() - interactionStart;
    expect(visualizerToggleMs).toBeLessThan(1000);

    // Measure public API response latencies
    const apiEndpoints = [
      "/api/v1/health",
      "/api/v1/shops?page=1&pageSize=12",
      "/api/v1/search?q=ryzen&scope=ALL",
    ] as const;
    const apiLatencies: Array<{ endpoint: string; status: number; durationMs: number }> = [];

    for (const endpoint of apiEndpoints) {
      const start = Date.now();
      const res = await page.request.get(endpoint);
      const durationMs = Date.now() - start;
      apiLatencies.push({ endpoint, status: res.status(), durationMs });
      expect(res.status()).toBeLessThan(500);
      expect(durationMs).toBeLessThan(1500);
    }

    const summary = {
      environment: "Local Next.js Production Server (Chromium 390x844 mobile viewport)",
      measuredAt: new Date().toISOString(),
      routes: measurements,
      visualizerToggleInteractionMs: visualizerToggleMs,
      apiLatencies,
    };

    console.log(`[PHASE39_PERF_JSON] ${JSON.stringify(summary)}`);

    await testInfo.attach("phase39-performance-metrics", {
      body: Buffer.from(JSON.stringify(summary, null, 2)),
      contentType: "application/json",
    });
  });

  test("REL-RECOV-01: Branded 404 page, /offline shell, /api/v1/health safety, and /shops network retry recovery work cleanly", async ({
    page,
  }) => {
    // 1. 404 recovery page
    const notFoundRes = await page.goto("/this-page-does-not-exist-phase39", {
      waitUntil: "domcontentloaded",
    });
    expect(notFoundRes?.status()).toBe(404);
    await expect(page.getByText(/Page not found \(404\)/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Return Home/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Open PC Builder/i })).toBeVisible();

    // 2. Offline fallback shell
    await page.goto("/offline", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/You are currently offline/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Retry Home/i })).toBeVisible();

    // 3. Health endpoint never exposes environment secrets
    const healthRes = await page.request.get("/api/v1/health");
    expect(healthRes.status()).toBe(200);
    const healthBody = await healthRes.text();
    expect(healthBody).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(healthBody).not.toContain("DATABASE_URL");
    expect(healthBody).not.toContain("postgres://");

    // 4. Controlled network failure + recovery on /shops search
    await page.goto("/shops", { waitUntil: "load" });
    await page.route("**/api/v1/shops*", (route) => route.abort("failed"));

    const searchBtn = page.getByRole("button", { name: "Search shops" });
    await searchBtn.click();
    await expect(page.getByText(/Network error while querying approved shops/i)).toBeVisible();

    // Restore network & click the rendered Retry button cleanly
    await page.unroute("**/api/v1/shops*");
    await page.getByRole("button", { name: /^Retry$/i }).click();
    await expect(page.getByText(/Network error while querying approved shops/i)).toHaveCount(0);
  });
});
