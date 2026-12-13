import { getPublicEnv, getServerSupabaseServiceRoleKey, isSupabaseConfigured } from "@/lib/env";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export interface HealthStatus {
  service: "BuildMyRig";
  status: "ok" | "degraded";
  environmentConfigured: boolean;
  supabase: {
    publicConfigured: boolean;
    serviceRoleConfigured: boolean;
    reachable: boolean | null;
    note: string;
  };
  commercialPrivacyGuard: "enforced";
  timestamp: string;
}

/**
 * Evaluates application and Supabase readiness without leaking credentials or secrets.
 */
export async function getSystemHealth(): Promise<HealthStatus> {
  const publicConfigured = isSupabaseConfigured();
  const serviceRoleConfigured = Boolean(getServerSupabaseServiceRoleKey());
  const publicEnv = getPublicEnv();

  let reachable: boolean | null = null;
  let note = "Awaiting NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.";

  if (publicConfigured && publicEnv.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const client = await getSupabaseServerClient();
      if (client) {
        const { error } = await client.from("shops").select("id", { head: true, count: "exact" });
        reachable = !error;
        note = error
          ? `Supabase responded with status check error (${error.code ?? "UNKNOWN"}).`
          : "Supabase connection verified.";
      }
    } catch {
      reachable = false;
      note = "Supabase endpoint unreachable from local environment.";
    }
  }

  return {
    service: "BuildMyRig",
    status: publicConfigured && reachable === false ? "degraded" : "ok",
    environmentConfigured: publicConfigured,
    supabase: {
      publicConfigured,
      serviceRoleConfigured,
      reachable,
      note,
    },
    commercialPrivacyGuard: "enforced",
    timestamp: new Date().toISOString(),
  };
}
