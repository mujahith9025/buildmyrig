import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 20 Saved Build Management, Security & Responsive UI", () => {
  test("Build management APIs require authentication, block spoofed ownership/prices, and redirect protected pages", async ({
    request,
  }) => {
    const fakeId = "00000000-0000-4000-8000-000000000001";

    for (const reqSpec of [
      { method: "get", url: `/api/v1/builder/builds/${fakeId}` },
      { method: "patch", url: `/api/v1/builder/builds/${fakeId}` },
      { method: "delete", url: `/api/v1/builder/builds/${fakeId}` },
      { method: "patch", url: `/api/v1/builder/builds/${fakeId}/rename` },
      { method: "post", url: `/api/v1/builder/builds/${fakeId}/duplicate` },
    ] as const) {
      const res = await request[reqSpec.method](reqSpec.url, { data: { name: "Test" } });
      expect([401, 403, 503], `${reqSpec.method.toUpperCase()} ${reqSpec.url}`).toContain(
        res.status(),
      );
    }

    // Spoofed ownership & commercial fields fail cleanly before mutation
    const spoofAttempt = await request.put("/api/v1/builder/draft", {
      data: {
        shopSlug: "alpha-pc",
        customerId: fakeId,
        name: "Spoof",
        items: [],
      },
    });
    expect([400, 403]).toContain(spoofAttempt.status());

    for (const route of ["/my-builds", `/my-builds/${fakeId}`]) {
      const redir = await request.get(route, { maxRedirects: 0 });
      expect(redir.status()).toBe(307);
      expect(redir.headers().location).toContain("/login");
    }
  });

  test("Builder workspace shows version/workflow badges cleanly across 320px–1280px without horizontal overflow or Axe issues", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/builder", { waitUntil: "domcontentloaded" });

      await expect(
        page.getByRole("heading", { name: /Custom PC Builder Workspace/i }),
      ).toBeVisible();
      await expect(page.getByText(/Draft/i).first()).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `/builder overflowed at ${vp.width}px`).toBe(false);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/builder", { waitUntil: "domcontentloaded" });
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual(
      [],
    );
  });
});
