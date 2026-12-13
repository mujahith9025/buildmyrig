import { expect, test } from "@playwright/test";

test.describe("BuildMyRig Phase 13 Super Admin Routes & API Security", () => {
  test("Unauthenticated visitors cannot access Phase 13 admin pages and are redirected cleanly to /admin/login", async ({
    request,
  }) => {
    const targets = [
      "/admin/shops",
      "/admin/shops/00000000-0000-4000-8000-000000000001",
      "/admin/users",
      "/admin/audit-logs",
      "/admin/dashboard",
    ];

    for (const target of targets) {
      const res = await request.get(target, { maxRedirects: 0 });
      expect(res.status(), `${target} should redirect unauthenticated visitors`).toBe(307);
      expect(res.headers().location).toContain(`/admin/login?next=${encodeURIComponent(target)}`);
    }
  });

  test("All Phase 13 Super Admin API endpoints reject unauthenticated callers cleanly", async ({
    request,
  }) => {
    const getEndpoints = [
      "/api/v1/admin/overview",
      "/api/v1/admin/invitations",
      "/api/v1/admin/shops",
      "/api/v1/admin/shops/00000000-0000-4000-8000-000000000001",
      "/api/v1/admin/users",
      "/api/v1/admin/audit-logs",
      "/api/v1/admin/notifications",
    ];

    for (const url of getEndpoints) {
      const res = await request.get(url);
      expect([401, 403, 503], `${url} must deny unauthenticated access`).toContain(res.status());
      const json = await res.json();
      expect(json.ok).toBe(false);
    }

    const reviewMutation = await request.post(
      "/api/v1/admin/shops/00000000-0000-4000-8000-000000000001/review",
      { data: { action: "APPROVE" } },
    );
    expect([401, 403, 503]).toContain(reviewMutation.status());

    const roleMutation = await request.patch(
      "/api/v1/admin/users/00000000-0000-4000-8000-000000000001/role",
      { data: { role: "SUPER_ADMIN", reason: "Unauthorized attempt" } },
    );
    expect([401, 403, 503]).toContain(roleMutation.status());
  });
});
