import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Admin Sign In",
  robots: {
    index: false,
    follow: false,
  },
};

interface PageProps {
  searchParams: Promise<{ next?: string; reason?: string; error?: string }>;
}

export default async function AdminLoginPage({ searchParams }: PageProps) {
  const params = await searchParams;
  return (
    <LoginForm
      portalRole="SUPER_ADMIN"
      title="Super Admin Sign In"
      description="Restricted administrative console access. Super Admin privileges cannot be self-registered."
      supabaseConfigured={isSupabaseConfigured()}
      nextPath={params.next}
      reason={params.reason}
      urlError={params.error}
    />
  );
}
