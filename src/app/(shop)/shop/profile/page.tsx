import { ShopProfileClient } from "@/components/shop/shop-profile-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { getOwnShopProfile } from "@/services/shop.service";

export const dynamic = "force-dynamic";

export default async function ShopProfilePage() {
  const context = await requirePageAccess(["SHOP_OWNER"], {
    loginPath: "/shop/login",
    requireApprovedShop: true,
  });

  let view: Awaited<ReturnType<typeof getOwnShopProfile>> | null = null;
  try {
    view = await getOwnShopProfile(context);
  } catch {
    view = null;
  }

  if (!view) {
    return (
      <Alert variant="error">
        <AlertTitle>Unable to Load Shop Profile</AlertTitle>
        <AlertDescription>
          Verify your shop association and Supabase credentials before retrying.
        </AlertDescription>
      </Alert>
    );
  }

  return <ShopProfileClient initialView={view} />;
}
