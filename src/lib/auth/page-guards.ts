import "server-only";

import { redirect } from "next/navigation";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { getRoleLandingPath } from "@/lib/auth/redirects";
import type { AuthenticatedContext } from "@/lib/auth/roles";
import type { AppRole } from "@/types/database.types";

/**
 * Defense-in-depth Server Component page guard. Ensures no protected layout or page renders
 * without server-verified Supabase session, role, and approval checks.
 */
export async function requirePageAccess(
  allowedRoles: readonly AppRole[],
  options: {
    loginPath?: "/login" | "/shop/login" | "/admin/login";
    requireApprovedShop?: boolean;
  } = {},
): Promise<AuthenticatedContext> {
  const loginPath = options.loginPath ?? "/login";

  let context: AuthenticatedContext;
  try {
    context = await getAuthenticatedContext();
  } catch {
    redirect(loginPath);
  }

  if (!allowedRoles.includes(context.role)) {
    redirect(
      context.role === "CUSTOMER"
        ? "/"
        : getRoleLandingPath(context.role, context.shopApprovalStatus),
    );
  }

  if (
    options.requireApprovedShop &&
    context.role === "SHOP_OWNER" &&
    context.shopApprovalStatus !== "APPROVED"
  ) {
    redirect("/shop/pending");
  }

  return context;
}
