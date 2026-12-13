import { ShopFollowUpsClient } from "@/components/shop/shop-followups-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { listShopFollowUps } from "@/services/shop-followup.service";

export const dynamic = "force-dynamic";

export default async function ShopFollowUpsPage() {
  const context = await requirePageAccess(["SHOP_OWNER"], {
    loginPath: "/shop/login",
    requireApprovedShop: true,
  });

  const initialDashboard = await listShopFollowUps(context, {});
  return <ShopFollowUpsClient initialDashboard={initialDashboard} />;
}
