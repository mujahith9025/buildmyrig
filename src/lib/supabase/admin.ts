import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getPublicEnv, getServerSupabaseServiceRoleKey, isSupabaseConfigured } from "@/lib/env";
import { AppError } from "@/lib/api/errors";
import type { Database } from "@/types/database.types";

/**
 * Creates a privileged service-role Supabase client strictly on the server.
 * Never import this module into client components.
 */
export function getSupabaseAdminClient(): SupabaseClient<Database> {
  const env = getPublicEnv();
  const serviceRoleKey = getServerSupabaseServiceRoleKey();

  if (!isSupabaseConfigured() || !serviceRoleKey) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Supabase service-role credentials are not configured yet.",
      503,
    );
  }

  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL!, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
