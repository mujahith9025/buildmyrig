import { CustomerRegisterForm } from "@/components/auth/customer-register-form";
import { isSupabaseConfigured } from "@/lib/env";

export default function CustomerRegisterPage() {
  return <CustomerRegisterForm supabaseConfigured={isSupabaseConfigured()} />;
}
