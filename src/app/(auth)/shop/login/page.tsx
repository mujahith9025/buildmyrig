import { LoginForm } from "@/components/auth/login-form";
import { isSupabaseConfigured } from "@/lib/env";

interface PageProps {
  searchParams: Promise<{ next?: string; reason?: string; error?: string }>;
}

export default async function ShopLoginPage({ searchParams }: PageProps) {
  const params = await searchParams;
  return (
    <LoginForm
      portalRole="SHOP_OWNER"
      title="Shop Owner Sign In"
      description="Sign in to manage approved shop inventory, incoming PC build enquiries, and WhatsApp follow-ups."
      supabaseConfigured={isSupabaseConfigured()}
      nextPath={params.next}
      reason={params.reason}
      urlError={params.error}
    />
  );
}
