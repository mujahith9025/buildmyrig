import { AccountSettingsForm } from "@/components/customer/account-settings-form";
import { requirePageAccess } from "@/lib/auth/page-guards";

export default async function CustomerAccountSettingsPage() {
  const context = await requirePageAccess(["CUSTOMER", "SHOP_OWNER", "SUPER_ADMIN"], {
    loginPath: "/login",
  });

  return <AccountSettingsForm accountEmail={context.email} />;
}
