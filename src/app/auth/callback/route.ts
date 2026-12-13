import { NextResponse, type NextRequest } from "next/server";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const type = searchParams.get("type");
  const requestedNext = searchParams.get("next");

  const defaultNext = type === "recovery" ? "/reset-password" : "/account";
  const nextPath = sanitizeRedirectPath(requestedNext, defaultNext);

  if (!code) {
    return NextResponse.redirect(new URL(`/login?error=missing_auth_code`, origin));
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(new URL(`/login?error=supabase_not_configured`, origin));
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL(`/login?error=verification_link_invalid`, origin));
  }

  // Record verification timestamp cleanly on profile if newly verified
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user?.email_confirmed_at) {
    await supabase
      .from("profiles")
      .update({ email_verified_at: user.email_confirmed_at })
      .eq("id", user.id);
  }

  return NextResponse.redirect(new URL(nextPath, origin));
}
