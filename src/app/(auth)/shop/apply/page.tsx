import { ShopApplyForm } from "@/components/auth/shop-apply-form";
import { isSupabaseConfigured } from "@/lib/env";

interface PageProps {
  searchParams: Promise<{ invite?: string }>;
}

export default async function ShopApplyPage({ searchParams }: PageProps) {
  const params = await searchParams;
  return (
    <ShopApplyForm supabaseConfigured={isSupabaseConfigured()} initialInviteToken={params.invite} />
  );
}
