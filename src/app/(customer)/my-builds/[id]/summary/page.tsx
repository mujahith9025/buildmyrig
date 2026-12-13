import { notFound } from "next/navigation";
import { FinalBuildSummaryClient } from "@/components/customer/final-build-summary-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { uuidSchema } from "@/lib/validation/common";
import { getFinalBuildSummary } from "@/services/build-summary.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function FinalBuildSummaryPage({ params }: PageProps) {
  const [{ id }, context] = await Promise.all([
    params,
    requirePageAccess(["CUSTOMER"], { loginPath: "/login" }),
  ]);

  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  let summary = null;
  try {
    summary = await getFinalBuildSummary(context, parsedId.data);
  } catch {
    summary = null;
  }

  if (!summary) {
    notFound();
  }

  return <FinalBuildSummaryClient initialSummary={summary} />;
}
