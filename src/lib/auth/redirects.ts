import type { AppRole, ShopApprovalStatus } from "@/types/database.types";

/**
 * Ensures any redirect path is strictly an internal relative route (no // or external schemes).
 */
export function sanitizeRedirectPath(candidate: string | null | undefined, fallback = "/"): string {
  if (!candidate) {
    return fallback;
  }
  const trimmed = candidate.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\") ||
    /[\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

/**
 * Returns the canonical server-determined landing path for an authenticated role & shop state.
 */
export function getRoleLandingPath(
  role: AppRole,
  shopApprovalStatus: ShopApprovalStatus | null,
): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "/admin/dashboard";
    case "SHOP_OWNER":
      return shopApprovalStatus === "APPROVED" ? "/shop/dashboard" : "/shop/pending";
    case "CUSTOMER":
    default:
      return "/my-builds";
  }
}

/**
 * Validates whether a requested return path is permitted for the verified user role.
 */
export function resolvePostLoginRedirect(
  role: AppRole,
  shopApprovalStatus: ShopApprovalStatus | null,
  requestedNext?: string | null,
): string {
  const defaultLanding = getRoleLandingPath(role, shopApprovalStatus);
  const safeNext = sanitizeRedirectPath(requestedNext, defaultLanding);

  if (safeNext === "/" || safeNext === defaultLanding) {
    return defaultLanding;
  }

  if (role === "SUPER_ADMIN") {
    return safeNext.startsWith("/admin") && safeNext !== "/admin/login" ? safeNext : defaultLanding;
  }

  if (role === "SHOP_OWNER") {
    if (shopApprovalStatus !== "APPROVED") {
      return "/shop/pending";
    }
    return safeNext.startsWith("/shop") && safeNext !== "/shop/login" && safeNext !== "/shop/apply"
      ? safeNext
      : "/shop/dashboard";
  }

  // Customers cannot be redirected into shop or admin dashboards
  if (safeNext.startsWith("/shop") || safeNext.startsWith("/admin")) {
    return defaultLanding;
  }

  return safeNext;
}
