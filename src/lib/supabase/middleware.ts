import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getRoleLandingPath, sanitizeRedirectPath } from "@/lib/auth/redirects";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import type { Database, ShopApprovalStatus } from "@/types/database.types";

const PROTECTED_CUSTOMER_PREFIXES = ["/my-builds", "/my-enquiries", "/notifications", "/account"];
const SHOP_OPERATIONAL_PREFIXES = [
  "/shop/dashboard",
  "/shop/inventory",
  "/shop/enquiries",
  "/shop/follow-ups",
  "/shop/customers",
  "/shop/reviews",
  "/shop/search",
  "/shop/profile",
  "/shop/reports",
  "/shop/settings",
];
const PROTECTED_ADMIN_PREFIXES = ["/admin"];
const AUTH_PUBLIC_ROUTES = new Set([
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/shop/login",
  "/shop/apply",
  "/admin/login",
]);

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function redirectToLogin(
  request: NextRequest,
  loginPath: "/login" | "/shop/login" | "/admin/login",
  reason?: string,
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = loginPath;
  url.searchParams.set("next", sanitizeRedirectPath(request.nextUrl.pathname));
  if (reason) {
    url.searchParams.set("reason", reason);
  }
  return NextResponse.redirect(url);
}

/**
 * Enforces baseline route protection and role redirection in Next.js proxy middleware.
 * Every protected page and API handler still re-verifies identity and permissions server-side.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const pathname = request.nextUrl.pathname;

  const isCustomerProtected = matchesPrefix(pathname, PROTECTED_CUSTOMER_PREFIXES);
  const isShopPending = pathname === "/shop/pending";
  const isShopOperational = matchesPrefix(pathname, SHOP_OPERATIONAL_PREFIXES);
  const isAdminProtected =
    matchesPrefix(pathname, PROTECTED_ADMIN_PREFIXES) && pathname !== "/admin/login";

  const hasAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"));

  if (!isSupabaseConfigured()) {
    if (isAdminProtected) {
      return redirectToLogin(request, "/admin/login");
    }
    if (isShopOperational || isShopPending) {
      return redirectToLogin(request, "/shop/login");
    }
    if (isCustomerProtected) {
      return redirectToLogin(request, "/login");
    }
    return response;
  }

  const env = getPublicEnv();
  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (isAdminProtected) {
      return redirectToLogin(
        request,
        "/admin/login",
        hasAuthCookie ? "session_expired" : undefined,
      );
    }
    if (isShopOperational || isShopPending) {
      return redirectToLogin(request, "/shop/login", hasAuthCookie ? "session_expired" : undefined);
    }
    if (isCustomerProtected) {
      return redirectToLogin(request, "/login", hasAuthCookie ? "session_expired" : undefined);
    }
    return response;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, account_status")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !profile ||
    profile.account_status === "SUSPENDED" ||
    profile.account_status === "DEACTIVATED"
  ) {
    if (isCustomerProtected || isShopOperational || isShopPending || isAdminProtected) {
      const suspendedUrl = request.nextUrl.clone();
      suspendedUrl.pathname = "/login";
      suspendedUrl.searchParams.set("error", "account_suspended");
      return NextResponse.redirect(suspendedUrl);
    }
    return response;
  }

  let shopApprovalStatus: ShopApprovalStatus | null = null;
  if (profile.role === "SHOP_OWNER") {
    const { data: ownedShop } = await supabase
      .from("shops")
      .select("approval_status")
      .eq("owner_user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (ownedShop) {
      shopApprovalStatus = ownedShop.approval_status;
    } else {
      const { data: member } = await supabase
        .from("shop_members")
        .select("shop_id")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();

      if (member) {
        const { data: memberShop } = await supabase
          .from("shops")
          .select("approval_status")
          .eq("id", member.shop_id)
          .is("deleted_at", null)
          .maybeSingle();
        shopApprovalStatus = memberShop?.approval_status ?? null;
      }
    }
  }

  if (AUTH_PUBLIC_ROUTES.has(pathname) && pathname !== "/reset-password") {
    const landing = getRoleLandingPath(profile.role, shopApprovalStatus);
    return NextResponse.redirect(new URL(landing, request.url));
  }

  if (isAdminProtected && profile.role !== "SUPER_ADMIN") {
    const landing =
      profile.role === "SHOP_OWNER" ? getRoleLandingPath(profile.role, shopApprovalStatus) : "/";
    return NextResponse.redirect(new URL(landing, request.url));
  }

  if ((isShopOperational || isShopPending) && profile.role !== "SHOP_OWNER") {
    const landing = profile.role === "SUPER_ADMIN" ? "/admin/dashboard" : "/";
    return NextResponse.redirect(new URL(landing, request.url));
  }

  if (profile.role === "SHOP_OWNER") {
    if (isShopOperational && shopApprovalStatus !== "APPROVED") {
      return NextResponse.redirect(new URL("/shop/pending", request.url));
    }
    if (isShopPending && shopApprovalStatus === "APPROVED") {
      return NextResponse.redirect(new URL("/shop/dashboard", request.url));
    }
  }

  if (isCustomerProtected && profile.role !== "CUSTOMER") {
    const landing = getRoleLandingPath(profile.role, shopApprovalStatus);
    return NextResponse.redirect(new URL(landing, request.url));
  }

  return response;
}

export { sanitizeRedirectPath };
