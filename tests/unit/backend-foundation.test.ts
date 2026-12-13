import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AppError } from "@/lib/api/errors";
import { fail, ok } from "@/lib/api/response";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import { scrubRecord } from "@/lib/logger";

describe("Core backend utilities (env, logger, API response)", () => {
  it("resolves public environment defaults cleanly without configured Supabase keys", () => {
    const env = getPublicEnv();
    expect(env.NEXT_PUBLIC_SITE_URL).toMatch(/^https?:\/\//);
    expect(typeof isSupabaseConfigured()).toBe("boolean");
  });

  it("scrubs sensitive secret and PII keys in log metadata", () => {
    const scrubbed = scrubRecord({
      requestId: "req-1",
      password: "secret-password",
      serviceRoleKey: "sb_secret_123",
      phone: "+919999999999",
      safeField: "visible",
    });

    expect(scrubbed.requestId).toBe("req-1");
    expect(scrubbed.safeField).toBe("visible");
    expect(scrubbed.password).toBe("[REDACTED]");
    expect(scrubbed.serviceRoleKey).toBe("[REDACTED]");
    expect(scrubbed.phone).toBe("[REDACTED]");
  });

  it("formats ok() and fail() responses with consistent JSON envelopes", async () => {
    const success = ok({ status: "ready" }, 200, "req-ok");
    expect(success.status).toBe(200);
    const successBody = await success.json();
    expect(successBody).toMatchObject({
      ok: true,
      data: { status: "ready" },
      meta: { requestId: "req-ok" },
    });

    const appErr = fail(new AppError("FORBIDDEN", "Denied", 403), "req-err");
    expect(appErr.status).toBe(403);
    const errBody = await appErr.json();
    expect(errBody).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN", message: "Denied" },
      meta: { requestId: "req-err" },
    });

    const parsed = z.object({ name: z.string().min(2) }).safeParse({ name: "" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const zodResp = fail(parsed.error, "req-zod");
      expect(zodResp.status).toBe(400);
      const zodBody = await zodResp.json();
      expect(zodBody.error.code).toBe("VALIDATION_ERROR");
    }
  });
});
