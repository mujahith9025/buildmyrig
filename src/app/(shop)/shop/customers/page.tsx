import { ShopCustomersClient } from "@/components/shop/shop-customers-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { listShopCustomersForOwner } from "@/services/shop-customers.service";

export const dynamic = "force-dynamic";

export default async function ShopCustomersPage() {
  const context = await requirePageAccess(["SHOP_OWNER"], {
    loginPath: "/shop/login",
    requireApprovedShop: true,
  });

  const initialData = await listShopCustomersForOwner(context).catch(() => ({
    shopId: context.shopId ?? "",
    canViewPii: false,
    totalCustomers: 0,
    customers: [],
  }));

  return <ShopCustomersClient initialData={initialData} />;
}
