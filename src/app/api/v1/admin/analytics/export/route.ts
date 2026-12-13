import { NextResponse } from "next/server";
import { fail } from "@/lib/api/response";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { enforceRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import {
  adminAnalyticsFilterSchema,
  adminExportQuerySchema,
} from "@/lib/validation/admin-analytics";
import { exportAdminReportCsv } from "@/services/admin-analytics.service";

export async function GET(request: Request) {
  try {
    const actor = await requireSuperAdmin();
    enforceRateLimit(
      getClientRateLimitKey(request, "admin-analytics-export", actor.userId),
      30,
      60_000,
    );

    const rawParams = Object.fromEntries(new URL(request.url).searchParams.entries());
    const query = adminExportQuerySchema.parse(rawParams);
    const filter = adminAnalyticsFilterSchema.parse(rawParams);
    const { filename, csv } = await exportAdminReportCsv(actor, query.type, filter);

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
