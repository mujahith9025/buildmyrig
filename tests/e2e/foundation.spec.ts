import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PHASE_11_WIDTHS = [320, 360, 390, 430, 768, 1024, 1280, 1440] as const;
const SHELL_ROUTES = [
  "/",
  "/shops",
  "/components",
  "/builder",
  "/login",
  "/register",
  "/shop/apply",
  "/shop/login",
] as const;

test.describe("BuildMyRig Phase 11 Foundation Verification", () => {
  test("GET /api/v1/health returns safe foundation status without leaking secrets", async ({
    request,
  }) => {
    const response = await request.get("/api/v1/health");
    expect(response.status()).toBe(200);

    const bodyText = await response.text();
    expect(bodyText).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(bodyText).not.toContain("sb_secret");

    const json = JSON.parse(bodyText);
    expect(json.ok).toBe(true);
    expect(json.data.service).toBe("BuildMyRig");
    expect(json.data.commercialPrivacyGuard).toBe("enforced");
    expect(json.meta.requestId).toBeTruthy();
  });

  for (const route of SHELL_ROUTES) {
    test(`Route ${route} passes responsive overflow, semantic h1, and console checks across all 8 widths`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];

      page.on("console", (msg) => {
        if (msg.type() === "error") {
          consoleErrors.push(msg.text());
        }
      });
      page.on("pageerror", (err) => {
        pageErrors.push(err.message);
      });

      for (const width of PHASE_11_WIDTHS) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(route, { waitUntil: "domcontentloaded" });

        const metrics = await page.evaluate(() => {
          const doc = document.documentElement;
          const h1Count = document.querySelectorAll("h1").length;
          const mainCount = document.querySelectorAll("main#main-content").length;
          return {
            scrollWidth: doc.scrollWidth,
            clientWidth: doc.clientWidth,
            h1Count,
            mainCount,
          };
        });

        expect(
          metrics.scrollWidth,
          `Horizontal overflow on ${route} at width ${width}px`,
        ).toBeLessThanOrEqual(metrics.clientWidth);
        expect(metrics.h1Count).toBe(1);
        expect(metrics.mainCount).toBe(1);
      }

      expect(consoleErrors, `Console errors on ${route}`).toEqual([]);
      expect(pageErrors, `Uncaught page errors on ${route}`).toEqual([]);
    });
  }

  test("Mobile interactive touch targets and 16px search input prevent mobile zoom/mis-taps", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const inputFontSize = await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>("#home-component-search");
      if (!input) return 0;
      return Number.parseFloat(getComputedStyle(input).fontSize);
    });
    expect(inputFontSize).toBeGreaterThanOrEqual(16);

    const undersizedControls = await page.evaluate(() => {
      const controls = Array.from(
        document.querySelectorAll<HTMLElement>(
          "header button, header a, nav[aria-label='Bottom customer navigation'] a",
        ),
      );
      return controls
        .map((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return null;
          return {
            text: (el.textContent || el.getAttribute("aria-label") || "control").trim(),
            height: rect.height,
          };
        })
        .filter(
          (item): item is { text: string; height: number } => item !== null && item.height < 44,
        );
    });

    expect(undersizedControls).toEqual([]);
  });

  test("Axe accessibility checks pass (0 critical/serious) on light and toggled dark themes", async ({
    page,
  }) => {
    for (const route of [
      "/",
      "/builder",
      "/login",
      "/register",
      "/shop/apply",
      "/shop/login",
      "/admin/login",
    ]) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(route, { waitUntil: "domcontentloaded" });

      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();

      const severe = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      );
      expect(severe, `Axe severe violations on ${route}`).toEqual([]);
    }

    await page.goto("/", { waitUntil: "domcontentloaded" });
    const toggle = page.getByRole("button", { name: /switch to dark mode/i });
    await toggle.click();

    await expect(page.locator("html")).toHaveClass(/dark/);

    const darkResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const darkSevere = darkResults.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(darkSevere).toEqual([]);
  });
});
