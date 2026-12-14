import { ok, withApiHandler } from "@/lib/api/response";
import { logEvent } from "@/lib/logger";
import { assertSameOrigin } from "@/lib/security/csrf";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { webVitalTelemetrySchema } from "@/lib/validation/telemetry";

/**
 * Accepts anonymous, query-free, cookie-free Core Web Vitals samples in production
 * and emits structured runtime logs for Vercel log drains / monitoring dashboards.
 */
export const POST = withApiHandler(async (request, { requestId }) => {
  assertSameOrigin(request);
  await enforceDistributedRateLimit(getClientRateLimitKey(request, "rum-vitals"), 30, 60_000);

  const rawBody: unknown = await request.json();
  const sample = webVitalTelemetrySchema.parse(rawBody);

  const level = sample.rating === "poor" ? "warn" : "info";
  logEvent(level, "RUM Core Web Vital recorded", {
    requestId,
    metricName: sample.metricName,
    value: Number(sample.value.toFixed(sample.metricName === "CLS" ? 4 : 1)),
    rating: sample.rating,
    pathname: sample.pathname,
    deviceClass: sample.deviceClass,
  });

  return ok({ accepted: true }, 202, requestId);
});
