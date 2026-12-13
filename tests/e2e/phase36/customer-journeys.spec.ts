import { expect, test } from "@playwright/test";

test.describe("Phase 36 Customer E2E Public & Interactive Journeys", () => {
  test("CUS-E2E-01: Customer browses Homepage -> Global Search -> Shops -> Catalogue -> PC Builder -> 3D Visualizer -> Compare with visual evidence", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // 1. Homepage load & hero search navigation
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /Build Your Custom PC with Verified Local Shops/i }),
    ).toBeVisible();
    await testInfo.attach("homepage-mobile", {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });

    await page.locator("#home-component-search").fill("Ryzen 7");
    await page.getByRole("button", { name: /^Search Platform$/i }).click();
    await page.waitForURL(/\/search\?q=Ryzen\+7|\/search\?q=Ryzen%207/);

    // 2. Unified Search scope filtering, sorting & fallback suggestion click
    await expect(page.getByRole("heading", { name: /Global BuildMyRig Search/i })).toBeVisible();
    await page.getByRole("button", { name: /^Components/i }).click();
    await expect(page.getByRole("button", { name: /^Components/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.locator("#search-sort-select").selectOption("name_asc");
    await testInfo.attach("global-search-mobile", {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });

    // 3. Approved shops directory & search/filter sheet
    await page.goto("/shops", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Approved Computer Shops/i })).toBeVisible();
    await testInfo.attach("shops-directory-mobile", {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });

    // 4. Component catalogue browsing
    await page.goto("/components", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // 5. PC Builder interactive configuration state & navigation to 3D Visualizer
    await page.goto("/builder", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Custom PC Builder Workspace/i })).toBeVisible();
    await page.locator("#builder-name-input").fill("Phase 36 QA Workstation");
    const workstationBtn = page.getByRole("button", { name: /Workstation|Productivity/i }).first();
    await workstationBtn.click();
    await expect(page.getByText(/Smart Upgrade & Alternative Suggestions/i)).toBeVisible();
    await testInfo.attach("pc-builder-mobile", {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });

    // 6. Interactive 3D Builder view modes & 2D schematic fallback toggle
    await page.getByRole("link", { name: /3D Cabinet Preview/i }).click();
    await page.waitForURL(/\/visualizer/);
    await expect(page.getByRole("tab", { name: /Normal Exterior/i })).toBeVisible();
    await page.getByRole("tab", { name: /Transparent Shell/i }).click();
    await expect(page.getByRole("tab", { name: /Transparent Shell/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.getByRole("button", { name: /2D Schematic Fallback|Try 3D View/i }).click();
    await expect(page.getByText(/2D Schematic Fallback View Active/i)).toBeVisible();
    await testInfo.attach("visualizer-fallback-mobile", {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });

    // 7. Comparison workspace mode switch & price privacy guard notice
    await page.goto("/compare", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /Hardware & PC Build Comparison/i }),
    ).toBeVisible();
    await page.getByRole("tab", { name: /Compare Saved Builds/i }).click();
    await expect(page.getByText(/Customer Sign-In Required/i)).toBeVisible();
  });
});
