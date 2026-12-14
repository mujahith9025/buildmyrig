import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url().optional().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().url().optional(),
});

function sanitizeOptional(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

export function getPublicEnv() {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SITE_URL: sanitizeOptional(process.env.NEXT_PUBLIC_SITE_URL),
    NEXT_PUBLIC_SUPABASE_URL: sanitizeOptional(process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: sanitizeOptional(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    NEXT_PUBLIC_SENTRY_DSN: sanitizeOptional(process.env.NEXT_PUBLIC_SENTRY_DSN),
  });

  if (!parsed.success) {
    return {
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
      NEXT_PUBLIC_SENTRY_DSN: undefined,
    };
  }

  return parsed.data;
}

export function isSupabaseConfigured(): boolean {
  const env = getPublicEnv();
  return Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * Server-only environment reader. Never import this from client components
 * when reading sensitive keys.
 */
export function getServerSupabaseServiceRoleKey(): string | undefined {
  if (typeof window !== "undefined") {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY must never be accessed in the browser.");
  }
  return sanitizeOptional(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Optional server-only Upstash Redis REST configuration for multi-region distributed rate limiting.
 */
export function getServerRateLimitRedisEnv(): {
  restUrl: string | undefined;
  restToken: string | undefined;
} {
  if (typeof window !== "undefined") {
    throw new Error("UPSTASH_REDIS_REST_TOKEN must never be accessed in the browser.");
  }
  return {
    restUrl: sanitizeOptional(process.env.UPSTASH_REDIS_REST_URL),
    restToken: sanitizeOptional(process.env.UPSTASH_REDIS_REST_TOKEN),
  };
}
