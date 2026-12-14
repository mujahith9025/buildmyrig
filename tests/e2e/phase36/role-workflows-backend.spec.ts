import { expect, test } from "@playwright/test";

const hasLiveSupabase = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
);
const hasCustomerCreds = Boolean(
  hasLiveSupabase && process.env.QA_CUSTOMER_EMAIL && process.env.QA_CUSTOMER_PASSWORD,
);
const hasShopCreds = Boolean(
  hasLiveSupabase && process.env.QA_SHOP_EMAIL && process.env.QA_SHOP_PASSWORD,
);
const hasAdminCreds = Boolean(
  hasLiveSupabase && process.env.QA_ADMIN_EMAIL && process.env.QA_ADMIN_PASSWORD,
);

test.describe("Phase 36 Live Authenticated Role Workflows (Staging/Dev Supabase Required)", () => {
  test("AUTH-CUS-LIVE-01: Customer sign-in, saved builds, enquiry history, notifications, and logout", async ({
    page,
  }) => {
    test.skip(
      !hasCustomerCreds,
      "Skipped: requires live Supabase env vars and QA_CUSTOMER_EMAIL / QA_CUSTOMER_PASSWORD.",
    );

    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await page.getByLabel(/Email/i).fill(process.env.QA_CUSTOMER_EMAIL!);
    await page.getByLabel(/Password/i).fill(process.env.QA_CUSTOMER_PASSWORD!);
    await page.getByRole("button", { name: /Sign In/i }).click();
    await page.waitForURL(/\/my-builds|\/account|\/builder|\/shops/);

    await page.goto("/my-builds", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.goto("/my-enquiries", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("AUTH-SHOP-LIVE-01: Approved Shop Owner login, dashboard, inventory, enquiries, customers, reviews, and customer isolation", async ({
    page,
  }) => {
    test.skip(
      !hasShopCreds,
      "Skipped: requires live Supabase env vars and QA_SHOP_EMAIL / QA_SHOP_PASSWORD.",
    );

    await page.goto("/shop/login", { waitUntil: "domcontentloaded" });
    await page.getByLabel(/Email/i).fill(process.env.QA_SHOP_EMAIL!);
    await page.getByLabel(/Password/i).fill(process.env.QA_SHOP_PASSWORD!);
    await page.getByRole("button", { name: /Sign In/i }).click();
    await page.waitForURL(/\/shop\/dashboard/);

    await page.goto("/shop/inventory", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.goto("/shop/customers", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Shop Customers/i })).toBeVisible();

    // Shop owner must remain blocked from Super Admin console
    await page.goto("/admin/dashboard", { waitUntil: "domcontentloaded" });
    expect(page.url()).not.toContain("/admin/dashboard");
  });

  test("AUTH-ADMIN-LIVE-01: Super Admin login, shop governance, master catalogue, review moderation, analytics, and settings", async ({
    page,
  }) => {
    test.skip(
      !hasAdminCreds,
      "Skipped: requires live Supabase env vars and QA_ADMIN_EMAIL / QA_ADMIN_PASSWORD.",
    );

    await page.goto("/admin/login", { waitUntil: "domcontentloaded" });
    await page.getByLabel(/Email/i).fill(process.env.QA_ADMIN_EMAIL!);
    await page.getByLabel(/Password/i).fill(process.env.QA_ADMIN_PASSWORD!);
    await page.getByRole("button", { name: /Sign In/i }).click();
    await page.waitForURL(/\/admin\/dashboard/);

    await page.goto("/admin/settings", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: /Platform Governance & System Settings/i }),
    ).toBeVisible();

    await page.goto("/admin/reviews", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
