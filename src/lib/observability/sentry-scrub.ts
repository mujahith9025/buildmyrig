import type { ErrorEvent } from "@sentry/nextjs";
import { scrubRecord } from "@/lib/logger";

const SCRUBBED_HEADER_KEYS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-supabase-auth",
  "x-vercel-protection-bypass",
  "x-forwarded-for",
  "x-real-ip",
]);

function scrubStringUri(value: string): string {
  return value.replace(/:\/\/[^:@\s]+:[^@\s]+@/g, "://[REDACTED]@");
}

export function scrubSentryEvent(event: ErrorEvent): ErrorEvent {
  if (event.message) {
    event.message = scrubStringUri(event.message);
  }

  if (event.user) {
    event.user = event.user.id ? { id: String(event.user.id) } : undefined;
  }

  if (event.extra) {
    event.extra = scrubRecord(event.extra);
  }

  if (event.tags) {
    const cleanTags: Record<string, string | number | boolean | undefined> = {};
    for (const [key, val] of Object.entries(event.tags)) {
      const scrubbed = scrubRecord({ [key]: val })[key];
      cleanTags[key] =
        typeof scrubbed === "string" ||
        typeof scrubbed === "number" ||
        typeof scrubbed === "boolean"
          ? scrubbed
          : "[REDACTED]";
    }
    event.tags = cleanTags as ErrorEvent["tags"];
  }

  if (event.contexts) {
    event.contexts = scrubRecord(
      event.contexts as Record<string, unknown>,
    ) as ErrorEvent["contexts"];
  }

  if (event.request) {
    if (event.request.headers) {
      const cleanHeaders: Record<string, string> = {};
      for (const [k, v] of Object.entries(event.request.headers)) {
        cleanHeaders[k] = SCRUBBED_HEADER_KEYS.has(k.toLowerCase())
          ? "[REDACTED]"
          : scrubStringUri(v);
      }
      event.request.headers = cleanHeaders;
    }
    if (event.request.cookies) {
      event.request.cookies = { redacted: "[REDACTED]" };
    }
    if (
      event.request.data &&
      typeof event.request.data === "object" &&
      !Array.isArray(event.request.data)
    ) {
      event.request.data = scrubRecord(event.request.data as Record<string, unknown>);
    } else if (typeof event.request.data === "string") {
      event.request.data = "[REDACTED]";
    }
  }

  if (Array.isArray(event.breadcrumbs)) {
    event.breadcrumbs = event.breadcrumbs.map((crumb) => ({
      ...crumb,
      message: crumb.message ? scrubStringUri(crumb.message) : crumb.message,
      data: crumb.data ? scrubRecord(crumb.data) : crumb.data,
    }));
  }

  if (event.exception?.values) {
    event.exception.values = event.exception.values.map((ex) => ({
      ...ex,
      value: ex.value ? scrubStringUri(ex.value) : ex.value,
    }));
  }

  return event;
}
