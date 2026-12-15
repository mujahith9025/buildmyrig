import { NextResponse, type NextRequest } from "next/server";
import { completeAuthCallback } from "@/lib/auth/oauth-callback";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const supabase = await getSupabaseServerClient();

  const targetPath = await completeAuthCallback({
    code: searchParams.get("code"),
    type: searchParams.get("type"),
    requestedNext: searchParams.get("next"),
    rawPortal: searchParams.get("portal"),
    oauthError: searchParams.get("error"),
    supabase,
  });

  return NextResponse.redirect(new URL(targetPath, origin));
}
