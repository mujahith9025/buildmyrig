"use client";

import { useReportWebVitals } from "next/web-vitals";
import {
  ALLOWED_RUM_METRICS,
  classifyDeviceClass,
  sanitizeRoutePathname,
} from "@/lib/validation/telemetry";

const ALLOWED_SET = new Set<string>(ALLOWED_RUM_METRICS);
const sentMetricKeys = new Set<string>();
const MAX_SESSION_BEACONS = 18;

/**
 * Privacy-preserving, zero-cookie Core Web Vitals reporter.
 * Dispatches deduplicated anonymized LCP/INP/CLS/FCP/TTFB samples in production builds only.
 */
export function WebVitalsObserver() {
  useReportWebVitals((metric) => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof window === "undefined") return;
    if (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost") {
      return;
    }
    if (!ALLOWED_SET.has(metric.name)) return;
    if (sentMetricKeys.size >= MAX_SESSION_BEACONS) return;

    const pathname = sanitizeRoutePathname(window.location.pathname);
    const dedupeKey = `${pathname}:${metric.name}`;
    if (sentMetricKeys.has(dedupeKey)) return;
    sentMetricKeys.add(dedupeKey);

    const payload = JSON.stringify({
      metricName: metric.name,
      value: metric.value,
      rating:
        metric.rating === "good" ||
        metric.rating === "needs-improvement" ||
        metric.rating === "poor"
          ? metric.rating
          : "good",
      pathname,
      deviceClass: classifyDeviceClass(window.innerWidth),
    });

    try {
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        const blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon("/api/v1/telemetry/vitals", blob);
      }
    } catch {
      // Telemetry failures must never impact user workflows
    }
  });

  return null;
}
