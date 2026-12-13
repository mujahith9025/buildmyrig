import { ShopSettingsClient } from "@/components/shop/shop-settings-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { getOwnShopProfile, listShopMembers } from "@/services/shop.service";

export const dynamic = "force-dynamic";

export default async function ShopSettingsPage() {
  const context = await requirePageAccess(["SHOP_OWNER"], {
    loginPath: "/shop/login",
    requireApprovedShop: true,
  });

  let data: {
    profile: Awaited<ReturnType<typeof getOwnShopProfile>>;
    members: Awaited<ReturnType<typeof listShopMembers>>;
  } | null = null;

  try {
    const [profile, members] = await Promise.all([
      getOwnShopProfile(context),
      listShopMembers(context),
    ]);
    data = { profile, members };
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <Alert variant="error">
        <AlertTitle>Unable to Load Shop Settings</AlertTitle>
        <AlertDescription>
          Verify your shop approval status and database configuration before retrying.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <ShopSettingsClient
      accountEmail={context.email}
      initialProfile={data.profile}
      initialMembers={data.members}
    />
  );
}
