import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { getPublicEnv, getServerSupabaseServiceRoleKey, isSupabaseConfigured } from "@/lib/env";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { STORAGE_BUCKETS } from "@/lib/supabase/storage";

const REPORT_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const OBJECT_KEY_REGEX = /^BMR-[A-Za-z0-9_-]{4,64}\.pdf$/;

/**
 * Validates a build report filename key against strict traversal-safe rules.
 */
export function sanitizeReportObjectKey(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim() ?? "";
  if (!OBJECT_KEY_REGEX.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function resolveSigningSecret(): string | null {
  const serviceRoleKey = getServerSupabaseServiceRoleKey();
  if (!serviceRoleKey) {
    return null;
  }
  return `${serviceRoleKey}::buildmyrig-build-report-v1`;
}

/**
 * Creates a compact HMAC-SHA256 signature binding an object key and expiration timestamp.
 */
export function signBuildReportToken(objectKey: string, expUnixSec: number): string | null {
  const safeKey = sanitizeReportObjectKey(objectKey);
  const secret = resolveSigningSecret();
  if (!safeKey || !secret || !Number.isFinite(expUnixSec)) {
    return null;
  }
  return createHmac("sha256", secret)
    .update(`${safeKey}:${Math.floor(expUnixSec)}`)
    .digest("hex")
    .slice(0, 24);
}

/**
 * Verifies expiration and constant-time HMAC signature for a signed PDF download link.
 */
export function verifyBuildReportToken(
  objectKey: string,
  expUnixSec: number,
  sig: string | null | undefined,
  nowUnixSec = Math.floor(Date.now() / 1000),
): boolean {
  const safeKey = sanitizeReportObjectKey(objectKey);
  const trimmedSig = sig?.trim() ?? "";
  if (
    !safeKey ||
    !Number.isInteger(expUnixSec) ||
    expUnixSec < nowUnixSec ||
    !/^[a-f0-9]{24}$/i.test(trimmedSig)
  ) {
    return false;
  }

  const expected = signBuildReportToken(safeKey, expUnixSec);
  if (!expected) {
    return false;
  }

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(trimmedSig.toLowerCase(), "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Resolves the canonical public origin for clickable report links sent inside WhatsApp.
 */
export function resolveReportLinkOrigin(request: Request): string {
  const envOrigin = getPublicEnv().NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  if (envOrigin && !envOrigin.includes("localhost") && !envOrigin.includes("127.0.0.1")) {
    return envOrigin;
  }

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  return new URL(request.url).origin;
}

/**
 * Persists a generated Build Now PDF in private Supabase Storage and returns an HMAC-signed
 * BuildMyRig URL suitable for sharing directly in Shop WhatsApp messages.
 */
export async function storeAndSignBuildReportPdf(params: {
  objectKey: string;
  pdfBytes: Uint8Array;
  origin: string;
}): Promise<string | null> {
  const safeKey = sanitizeReportObjectKey(params.objectKey);
  if (!safeKey || !isSupabaseConfigured() || !getServerSupabaseServiceRoleKey()) {
    return null;
  }

  try {
    const adminClient = getSupabaseAdminClient();
    const { error } = await adminClient.storage
      .from(STORAGE_BUCKETS.BUILD_REPORTS)
      .upload(safeKey, Buffer.from(params.pdfBytes), {
        contentType: "application/pdf",
        cacheControl: "3600",
        upsert: true,
      });

    if (error) {
      return null;
    }

    const expUnixSec = Math.floor(Date.now() / 1000) + REPORT_TTL_SECONDS;
    const sig = signBuildReportToken(safeKey, expUnixSec);
    if (!sig) {
      return null;
    }

    const base = params.origin.replace(/\/+$/, "");
    return `${base}/api/v1/builder/report-pdf/file?k=${encodeURIComponent(safeKey)}&e=${expUnixSec}&s=${sig}`;
  } catch {
    return null;
  }
}
