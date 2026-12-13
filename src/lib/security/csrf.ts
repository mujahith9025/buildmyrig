import { AppError } from "@/lib/api/errors";
import { getPublicEnv } from "@/lib/env";

/**
 * Verifies same-origin browser submissions for cookie-backed state mutations
 * using Sec-Fetch-Site, Origin, and Referer defense-in-depth checks.
 */
export function assertSameOrigin(request: Request): void {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    throw new AppError("FORBIDDEN", "Cross-site state-changing request rejected.", 403);
  }

  let requestOrigin: string;
  try {
    requestOrigin = new URL(request.url).origin;
  } catch {
    requestOrigin = new URL(getPublicEnv().NEXT_PUBLIC_SITE_URL).origin;
  }

  const configuredOrigin = new URL(getPublicEnv().NEXT_PUBLIC_SITE_URL).origin;

  const originHeader = request.headers.get("origin");
  if (originHeader) {
    if (originHeader !== requestOrigin && originHeader !== configuredOrigin) {
      throw new AppError("FORBIDDEN", "Cross-origin state-changing request rejected.", 403);
    }
    return;
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader) {
    try {
      const refererOrigin = new URL(refererHeader).origin;
      if (refererOrigin !== requestOrigin && refererOrigin !== configuredOrigin) {
        throw new AppError("FORBIDDEN", "Cross-origin referer request rejected.", 403);
      }
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError("FORBIDDEN", "Invalid referer origin rejected.", 403);
    }
  }
}
