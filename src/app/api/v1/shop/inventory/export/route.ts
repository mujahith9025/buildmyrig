import { NextResponse } from "next/server";
import { withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { exportShopInventoryCsv } from "@/services/shop-stock.service";

export const GET = withApiHandler(async () => {
  const context = await requireShopPermission("SHOP_INVENTORY_MANAGE");
  const { filename, csv } = await exportShopInventoryCsv(context);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
});
