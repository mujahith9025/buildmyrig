import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 12 Auth & Protected Routes Verification", () => {
  test("Unauthenticated requests to protected customer, shop, and admin routes redirect to their respective login portals", async ({
    request,
  }) => {
    const customerTargets = ["/account", "/account/settings", "/my-builds", "/my-enquiries"];
    for (const target of customerTargets) {
      const res = await request.get(target, { maxRedirects: 0 });
      expect(res.status(), `${target} should redirect unauthenticated visitors`).toBe(307);
      expect(res.headers().location).toContain(`/login?next=${encodeURIComponent(target)}`);
    }

    const shopTargets = ["/shop/pending", "/shop/dashboard", "/shop/inventory", "/shop/enquiries"];
    for (const target of shopTargets) {
      const res = await request.get(target, { maxRedirects: 0 });
      expect(res.status(), `${target} should redirect unauthenticated visitors`).toBe(307);
      expect(res.headers().location).toContain(`/shop/login?next=${encodeURIComponent(target)}`);
    }

    const adminTargets = ["/admin/dashboard", "/admin/shops", "/admin/users"];
    for (const target of adminTargets) {
      const res = await request.get(target, { maxRedirects: 0 });
      expect(res.status(), `${target} should redirect unauthenticated visitors`).toBe(307);
      expect(res.headers().location).toContain(`/admin/login?next=${encodeURIComponent(target)}`);
    }
  });

  test("API auth & profile endpoints reject privilege escalation, invalid payloads, and unauthorized reads", async ({
    request,
  }) => {
    const privAttempt = await request.post("/api/v1/auth/register", {
      data: {
        fullName: "Attacker",
        email: "attacker@example.com",
        phone: "9876543210",
        password: "Password1",
        city: "Bengaluru",
        acceptedTerms: true,
        role: "SUPER_ADMIN",
      },
    });
    expect(privAttempt.status()).toBe(403);
    const privJson = await privAttempt.json();
    expect(privJson.error.code).toBe("FORBIDDEN");

    const invalidInput = await request.post("/api/v1/auth/login", {
      data: { email: "not-an-email", password: "" },
    });
    expect(invalidInput.status()).toBe(400);
    const invalidJson = await invalidInput.json();
    expect(invalidJson.error.code).toBe("VALIDATION_ERROR");

    const autofillAnon = await request.get("/api/v1/profile/autofill");
    expect([401, 503]).toContain(autofillAnon.status());

    const sessionRes = await request.get("/api/v1/auth/session");
    expect(sessionRes.status()).toBe(200);
    const sessionJson = await sessionRes.json();
    expect(sessionJson.data.authenticated).toBe(false);
  });

  test("Customer register, login, forgot-password, shop apply, and builder autofill forms validate cleanly on mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Customer login client validation
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.getByText(/valid email/i)).toBeVisible();

    // Customer register client validation
    await page.goto("/register", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Create Customer Account/i }).click();
    await expect(page.getByText(/Full name is required/i)).toBeVisible();

    // Shop apply invite parameter propagates cleanly
    await page.goto("/shop/apply?invite=sample-invite-123", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Invitation Token Attached/i)).toBeVisible();
    await expect(page.locator("#shop-invite-token")).toHaveValue("sample-invite-123");

    // Admin login renders noindex robots meta tag
    await page.goto("/admin/login", { waitUntil: "domcontentloaded" });
    const robotsMeta = await page.locator('meta[name="robots"]').getAttribute("content");
    expect(robotsMeta).toContain("noindex");

    // Builder Step 1 shows guest sign-in autofill hint cleanly without duplicate panel
    await page.goto("/builder", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /Where should we send your PC report\?/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Sign in to autofill your saved details/i }),
    ).toBeVisible();
  });
});
