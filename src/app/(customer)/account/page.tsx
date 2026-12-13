import { ProfileManager } from "@/components/customer/profile-manager";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { getUserProfile, listCustomerAddresses } from "@/services/profile.service";

export default async function CustomerAccountPage() {
  const context = await requirePageAccess(["CUSTOMER", "SHOP_OWNER", "SUPER_ADMIN"], {
    loginPath: "/login",
  });

  const [profile, addresses] = await Promise.all([
    getUserProfile(context.userId),
    listCustomerAddresses(context.userId),
  ]);

  return <ProfileManager initialProfile={profile} initialAddresses={addresses} />;
}
