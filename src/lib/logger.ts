export type LogLevel = "info" | "warn" | "error";

const REDACTED_KEYS = new Set([
  "password",
  "token",
  "secret",
  "apikey",
  "servicerole",
  "authorization",
  "cookie",
  "phone",
  "whatsapp",
  "email",
  "purchaseprice",
  "sellingprice",
  "margin",
]);

function scrubValue(key: string, value: unknown): unknown {
  const normalized = key.toLowerCase().replace(/[-_]/g, "");
  for (const forbidden of REDACTED_KEYS) {
    if (normalized.includes(forbidden)) {
      return "[REDACTED]";
    }
  }
  if (typeof value === "string") {
    return value.replace(/:\/\/[^:@\s]+:[^@\s]+@/g, "://[REDACTED]@");
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return scrubRecord(value as Record<string, unknown>);
  }
  return value;
}

export function scrubRecord(meta: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    clean[k] = scrubValue(k, v);
  }
  return clean;
}

export function logEvent(
  level: LogLevel,
  message: string,
  meta: Record<string, unknown> = {},
): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...scrubRecord(meta),
  };

  if (level === "error") {
    console.error(JSON.stringify(payload));
  } else if (level === "warn") {
    console.warn(JSON.stringify(payload));
  } else {
    console.info(JSON.stringify(payload));
  }
}
