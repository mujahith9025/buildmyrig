import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { ShopReportsClient } from "@/components/shop/shop-reports-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { hasShopPermission } from "@/lib/auth/permissions";
import { getShopReportsAnalytics } from "@/services/shop-reports.service";

export const dynamic = "force-dynamic";

export default async function ShopReportsPage() {
  const context = await requirePageAccess(["SHOP_OWNER"], {
    loginPath: "/shop/login",
    requireApprovedShop: true,
  });

  if (!hasShopPermission(context.shopMemberRole, "SHOP_REPORTS_VIEW")) {
    return (
      <Alert variant="error">
        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>Reports Access Restricted</AlertTitle>
        <AlertDescription className="space-y-3 text-xs sm:text-sm">
          <p>
            Shop enquiry analytics and CSV exports require Shop Owner or Manager authorization.
            Staff accounts can manage enquiries and follow-ups from the Inbox and Follow-Up
            Dashboard.
          </p>
          <Button asChild size="sm" variant="outline" className="min-h-10">
            <Link href="/shop/follow-ups">Go to Follow-Up Dashboard</Link>
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const initialReport = await getShopReportsAnalytics(context, { range: "LAST_30_DAYS" });
  return <ShopReportsClient initialReport={initialReport} />;
}
