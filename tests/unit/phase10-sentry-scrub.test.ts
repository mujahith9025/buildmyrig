import type { ErrorEvent } from "@sentry/nextjs";
import { describe, expect, it } from "vitest";
import { scrubSentryEvent } from "@/lib/observability/sentry-scrub";

describe("Phase 10 Sentry PII & Commercial Privacy Scrubbing", () => {
  it("strips user PII, auth headers, cookies, DB credentials, and shop commercial prices", () => {
    const rawEvent: ErrorEvent = {
      type: undefined,
      message: "Failed query on postgresql://postgres:supersecret123@db.internal:5432/postgres",
      user: {
        id: "user-123",
        email: "customer@example.com",
        ip_address: "192.168.1.50",
        username: "customer_user",
      },
      extra: {
        email: "secret@example.com",
        phone: "+919876543210",
        whatsappNumber: "+919876543210",
        purchase_price_paise: 4500000,
        internalSellingPricePaise: 5100000,
        targetMarginBps: 1200,
        requestId: "req-safe-1",
      },
      request: {
        headers: {
          authorization: "Bearer secret-jwt",
          cookie: "sb-access-token=abc",
          "x-forwarded-for": "203.0.113.9",
          "user-agent": "Playwright",
        },
        cookies: { sb: "secret" },
        data: {
          password: "Password123!",
          sellingPrice: 99999,
          buildName: "Workstation Rig",
        },
      },
      exception: {
        values: [
          {
            type: "Error",
            value: "connect postgresql://admin:secretpass@10.0.0.5:5432/postgres failed",
          },
        ],
      },
    };

    const clean = scrubSentryEvent(rawEvent);

    expect(clean.message).toBe("Failed query on postgresql://[REDACTED]@db.internal:5432/postgres");
    expect(clean.user).toEqual({ id: "user-123" });
    expect(clean.extra).toEqual({
      email: "[REDACTED]",
      phone: "[REDACTED]",
      whatsappNumber: "[REDACTED]",
      purchase_price_paise: "[REDACTED]",
      internalSellingPricePaise: "[REDACTED]",
      targetMarginBps: "[REDACTED]",
      requestId: "req-safe-1",
    });
    expect(clean.request?.headers).toEqual({
      authorization: "[REDACTED]",
      cookie: "[REDACTED]",
      "x-forwarded-for": "[REDACTED]",
      "user-agent": "Playwright",
    });
    expect(clean.request?.cookies).toEqual({ redacted: "[REDACTED]" });
    expect(clean.request?.data).toEqual({
      password: "[REDACTED]",
      sellingPrice: "[REDACTED]",
      buildName: "Workstation Rig",
    });
    expect(clean.exception?.values?.[0]?.value).toBe(
      "connect postgresql://[REDACTED]@10.0.0.5:5432/postgres failed",
    );
  });
});
