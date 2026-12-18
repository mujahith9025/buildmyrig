import { AppError } from "@/lib/api/errors";
import { fail } from "@/lib/api/response";
import { sanitizeReportObjectKey, verifyBuildReportToken } from "@/lib/pdf/report-storage";
import { enforceDistributedRateLimit, getClientRateLimitKey } from "@/lib/security/rate-limit";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { STORAGE_BUCKETS } from "@/lib/supabase/storage";

export async function GET(request: Request) {
  const requestId = crypto.randomUUID();
  try {
    await enforceDistributedRateLimit(
      getClientRateLimitKey(request, "builder-report-download"),
      60,
      60_000,
      { failPolicy: "bounded-strict" },
    );

    const { searchParams } = new URL(request.url);
    const objectKey = sanitizeReportObjectKey(searchParams.get("k"));
    const expRaw = searchParams.get("e");
    const sig = searchParams.get("s");
    const expUnixSec = expRaw ? Number.parseInt(expRaw, 10) : Number.NaN;

    if (!objectKey || !verifyBuildReportToken(objectKey, expUnixSec, sig)) {
      throw new AppError("FORBIDDEN", "This PDF report link is invalid or has expired.", 403);
    }

    const adminClient = getSupabaseAdminClient();
    const { data, error } = await adminClient.storage
      .from(STORAGE_BUCKETS.BUILD_REPORTS)
      .download(objectKey);

    if (error || !data) {
      throw new AppError("NOT_FOUND", "Requested build PDF report was not found.", 404);
    }

    const pdfBuffer = Buffer.from(await data.arrayBuffer());
    return new Response(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${objectKey}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
        "X-Request-Id": requestId,
      },
    });
  } catch (error) {
    return fail(error, requestId);
  }
}
