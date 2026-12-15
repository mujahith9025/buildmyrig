import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import type { AppRole } from "@/types/database.types";

const PORTAL_LOGIN_PATHS: Record<AppRole, "/login" | "/shop/login" | "/admin/login"> = {
  CUSTOMER: "/login",
  SHOP_OWNER: "/shop/login",
  SUPER_ADMIN: "/admin/login",
};

/**
 * Parses an optional portal query parameter into a valid AppRole.
 */
export function parsePortalRoleParam(rawPortal: string | null | undefined): AppRole | undefined {
  if (rawPortal === "CUSTOMER" || rawPortal === "SHOP_OWNER" || rawPortal === "SUPER_ADMIN") {
    return rawPortal;
  }
  return undefined;
}

/**
 * Returns the canonical login route for a portal role.
 */
export function getLoginPathForPortal(
  portalRole?: AppRole,
): "/login" | "/shop/login" | "/admin/login" {
  if (!portalRole) {
    return "/login";
  }
  return PORTAL_LOGIN_PATHS[portalRole];
}

/**
 * Builds the OAuth callback URL on the current origin with portal context and safe next path.
 */
export function buildGoogleOAuthCallbackUrl(
  origin: string,
  portalRole: AppRole,
  nextPath?: string,
): string {
  const callbackUrl = new URL("/auth/callback", origin);
  callbackUrl.searchParams.set("portal", portalRole);

  if (nextPath) {
    const safeNext = sanitizeRedirectPath(nextPath, "");
    if (safeNext) {
      callbackUrl.searchParams.set("next", safeNext);
    }
  }

  return callbackUrl.toString();
}

/**
 * Maps auth query string flags (`reason` / `error`) to user-facing login notices.
 */
export function resolveLoginNoticeMessage(
  reason?: string | null,
  urlError?: string | null,
): string | null {
  if (reason === "session_expired") {
    return "Your session expired. Sign in again to continue.";
  }

  switch (urlError) {
    case "account_suspended":
      return "Your account is suspended or deactivated. Contact platform support.";
    case "verification_link_invalid":
      return "The verification or recovery link is invalid or expired. Request a new link.";
    case "oauth_cancelled":
      return "Google sign-in was cancelled. You can try again or sign in with your password.";
    case "oauth_failed":
    case "missing_auth_code":
      return "Google sign-in could not be completed. Please try again.";
    case "supabase_not_configured":
      return "Authentication service is not configured yet.";
    case "admin_role_required":
      return "Administrative credentials are required for this portal. Sign in with an authorized Super Admin Google account.";
    case "shop_role_required":
      return "Approved shop owner credentials are required for this portal. Apply as a partner shop or sign in with your registered shop owner account.";
    default:
      return null;
  }
}
