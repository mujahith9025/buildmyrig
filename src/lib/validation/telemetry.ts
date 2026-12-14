import { z } from "zod";

export const ALLOWED_RUM_METRICS = ["LCP", "INP", "CLS", "FCP", "TTFB"] as const;
export const ALLOWED_RUM_RATINGS = ["good", "needs-improvement", "poor"] as const;
export const ALLOWED_DEVICE_CLASSES = ["mobile", "tablet", "desktop"] as const;

export const webVitalTelemetrySchema = z
  .object({
    metricName: z.enum(ALLOWED_RUM_METRICS),
    value: z.number().finite().min(0).max(120_000),
    rating: z.enum(ALLOWED_RUM_RATINGS),
    pathname: z
      .string()
      .min(1)
      .max(120)
      .regex(/^\/[a-zA-Z0-9/_-]*$/, "Pathname must be a query-free static route segment."),
    deviceClass: z.enum(ALLOWED_DEVICE_CLASSES),
  })
  .strict();

export type WebVitalTelemetryInput = z.infer<typeof webVitalTelemetrySchema>;

export function classifyDeviceClass(
  viewportWidth: number,
): (typeof ALLOWED_DEVICE_CLASSES)[number] {
  if (viewportWidth < 768) return "mobile";
  if (viewportWidth < 1100) return "tablet";
  return "desktop";
}

export function sanitizeRoutePathname(rawPathname: string): string {
  const withoutQuery = rawPathname.split("?")[0]?.split("#")[0] ?? "/";
  const normalized = withoutQuery
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "/[id]")
    .replace(/\/+$/, "");
  return normalized.length > 0 ? normalized : "/";
}
