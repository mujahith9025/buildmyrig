import { describe, expect, it } from "vitest";
import {
  classifyDeviceClass,
  sanitizeRoutePathname,
  webVitalTelemetrySchema,
} from "@/lib/validation/telemetry";

describe("Stages 09–10 Privacy-Safe Core Web Vitals & Route Telemetry", () => {
  it("accepts clean query-free Core Web Vitals payloads and rejects unknown or PII-carrying keys", () => {
    const valid = webVitalTelemetrySchema.safeParse({
      metricName: "LCP",
      value: 1420.5,
      rating: "good",
      pathname: "/builder",
      deviceClass: "mobile",
    });
    expect(valid.success).toBe(true);

    const rejectedQuery = webVitalTelemetrySchema.safeParse({
      metricName: "INP",
      value: 112,
      rating: "good",
      pathname: "/search?q=secret-email@example.com",
      deviceClass: "mobile",
    });
    expect(rejectedQuery.success).toBe(false);

    const rejectedExtraKey = webVitalTelemetrySchema.safeParse({
      metricName: "CLS",
      value: 0.02,
      rating: "good",
      pathname: "/shops",
      deviceClass: "desktop",
      email: "leak@example.com",
    });
    expect(rejectedExtraKey.success).toBe(false);
  });

  it("strips UUID segments and query strings from route pathnames and separates device classes", () => {
    expect(sanitizeRoutePathname("/my-builds/11111111-1111-4111-8111-111111111111?tab=spec")).toBe(
      "/my-builds/[id]",
    );
    expect(sanitizeRoutePathname("/shops?city=Bengaluru")).toBe("/shops");
    expect(classifyDeviceClass(390)).toBe("mobile");
    expect(classifyDeviceClass(768)).toBe("tablet");
    expect(classifyDeviceClass(1440)).toBe("desktop");
  });
});
