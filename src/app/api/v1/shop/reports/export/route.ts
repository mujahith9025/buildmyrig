import { NextResponse } from "next/server";
import { fail } from "@/lib/api/response";
import { requireShopPermission } from "@/lib/auth/guards";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { shopReportFilterSchema } from "@/lib/validation/follow-up";
import { exportShopEnquiriesCsv } from "@/services/shop-reports.service";

export async function GET(request: Request) {
  try {
    const context = await requireShopPermission("SHOP_REPORTS_EXPORT");
    enforceRateLimit(
      getClientRateLimitKey(request, "shop-reports-export", context.userId),
      20,
      60_000,
    );

    const rawParams = Object.fromEntries(new URL(request.url).searchParams.entries());
    const filter = shopReportFilterSchema.parse(rawParams);
    const { filename, csv } = await exportShopEnquiriesCsv(context, filter);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return fail(error, crypto.randomUUID());
  }
}
