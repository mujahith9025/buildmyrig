import { LoginForm } from "@/components/auth/login-form";
import { isSupabaseConfigured } from "@/lib/env";

interface PageProps {
  searchParams: Promise<{ next?: string; reason?: string; error?: string }>;
}

export default async function CustomerLoginPage({ searchParams }: PageProps) {
  const params = await searchParams;
  return (
    <LoginForm
      portalRole="CUSTOMER"
      title="Customer Sign In"
      description="Access saved PC builds, autofill enquiry details, and review enquiry timelines."
      supabaseConfigured={isSupabaseConfigured()}
      nextPath={params.next}
      reason={params.reason}
      urlError={params.error}
    />
  );
}
