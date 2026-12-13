import { ShopDashboardClient } from "@/components/shop/shop-dashboard-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { getShopEnquiryDashboardMetrics } from "@/services/shop-enquiry.service";
import { getShopInventoryDashboard } from "@/services/shop-inventory.service";
import { getShopDashboardSummary } from "@/services/shop.service";

export const dynamic = "force-dynamic";

export default async function ShopDashboardPage() {
  const context = await requirePageAccess(["SHOP_OWNER"], {
    loginPath: "/shop/login",
    requireApprovedShop: true,
  });

  let summary: Awaited<ReturnType<typeof getShopDashboardSummary>> | null = null;
  let inventorySummary: Awaited<ReturnType<typeof getShopInventoryDashboard>> | null = null;
  let enquiryMetrics: Awaited<ReturnType<typeof getShopEnquiryDashboardMetrics>> | null = null;

  try {
    [summary, inventorySummary, enquiryMetrics] = await Promise.all([
      getShopDashboardSummary(context),
      getShopInventoryDashboard(context).catch(() => null),
      getShopEnquiryDashboardMetrics(context).catch(() => null),
    ]);
  } catch {
    summary = null;
  }

  if (!summary) {
    return (
      <Alert variant="error">
        <AlertTitle>Unable to Load Shop Dashboard</AlertTitle>
        <AlertDescription>
          Verify your shop approval status and database configuration before retrying.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <ShopDashboardClient
      summary={summary}
      inventorySummary={inventorySummary}
      enquiryMetrics={enquiryMetrics}
    />
  );
}
