import { NextResponse } from "next/server";
import { ok, withApiHandler } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import {
  exportShopInventoryReportCsv,
  getShopInventoryReports,
  type ShopInventoryReportType,
} from "@/services/shop-stock.service";

const REPORT_TYPES = new Set<ShopInventoryReportType>([
  "STOCK_SUMMARY",
  "LOW_STOCK",
  "OUT_OF_STOCK",
  "MOVEMENT_HISTORY",
  "CATEGORY_WISE",
  "RECENTLY_UPDATED",
  "RESERVED_STOCK",
]);

export const GET = withApiHandler(async (request, { requestId }) => {
  const context = await requireShopPermission("SHOP_DASHBOARD_VIEW");
  const url = new URL(request.url);
  const format = url.searchParams.get("format");
  const rawType = (url.searchParams.get("reportType") ??
    "STOCK_SUMMARY") as ShopInventoryReportType;
  const reportType: ShopInventoryReportType = REPORT_TYPES.has(rawType) ? rawType : "STOCK_SUMMARY";

  if (format === "csv") {
    const authExport = await requireShopPermission("SHOP_INVENTORY_MANAGE");
    const { filename, csv } = await exportShopInventoryReportCsv(authExport, reportType);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const report = await getShopInventoryReports(context);
  return ok(report, 200, requestId);
});
