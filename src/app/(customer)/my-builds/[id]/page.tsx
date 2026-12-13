import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Cpu, ShieldCheck, Store, Zap } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CompatibilityReportPanel } from "@/components/customer/compatibility-report-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePageAccess } from "@/lib/auth/page-guards";
import {
  BUILD_WORKFLOW_STATUS_LABELS,
  PC_BUILD_PURPOSE_LABELS,
  type PcBuildPurpose,
} from "@/lib/builder/selection-rules";
import { uuidSchema } from "@/lib/validation/common";
import { getCustomerBuildDetail } from "@/services/builder.service";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function SavedBuildDetailPage({ params }: PageProps) {
  const [{ id }, context] = await Promise.all([
    params,
    requirePageAccess(["CUSTOMER"], { loginPath: "/login" }),
  ]);

  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  let build = null;
  try {
    build = await getCustomerBuildDetail(context, parsedId.data);
  } catch {
    build = null;
  }

  if (!build) {
    notFound();
  }

  const purposeLabel =
    build.purpose && build.purpose in PC_BUILD_PURPOSE_LABELS
      ? PC_BUILD_PURPOSE_LABELS[build.purpose as PcBuildPurpose]
      : build.purpose;

  const hasUnavailable = build.items.some(
    (item) => item.liveAvailability && !item.liveAvailability.selectable,
  );

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" size="sm" asChild className="-ml-3">
          <Link href="/my-builds">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to My Builds</span>
          </Link>
        </Button>
      </div>

      <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  build.workflowStatus === "READY_FOR_ENQUIRY"
                    ? "success"
                    : build.workflowStatus === "INCOMPATIBLE"
                      ? "error"
                      : "warning"
                }
              >
                {BUILD_WORKFLOW_STATUS_LABELS[build.workflowStatus]}
              </Badge>
              {purposeLabel ? <Badge variant="primary">{purposeLabel}</Badge> : null}
              <Badge variant="neutral" className="font-mono">
                v{build.version}
              </Badge>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {build.name}
            </h1>
            {build.shop ? (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Shop:{" "}
                  <Link
                    href={`/shops/${build.shop.slug}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {build.shop.name}
                  </Link>
                </span>
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild className="min-h-11">
              <Link href={`/builder?buildId=${build.id}`}>
                <span>Edit in Builder</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild className="min-h-11">
              <Link href={`/my-builds/${build.id}/summary`}>
                <span>Final Summary &amp; Prepare</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Core Progress</p>
            <p className="mt-1 font-semibold text-foreground">
              {build.completedCoreSteps} of {build.totalCoreSteps} required slots
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Estimated System Load</p>
            <p className="mt-1 font-mono font-semibold text-foreground">
              {build.estimatedLoadWatts} W
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Recommended PSU Tier</p>
            <p className="mt-1 flex items-center gap-1 font-mono font-semibold text-primary">
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{build.recommendedPsuWatts} W+</span>
            </p>
          </div>
        </div>
      </section>

      {hasUnavailable ? (
        <Alert variant="warning">
          <AlertTitle>One or More Components Currently Unavailable at Shop</AlertTitle>
          <AlertDescription>
            Original saved selections remain preserved below. Open this build in the PC Builder to
            replace any unavailable or out-of-stock components before creating an enquiry.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert variant="info">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Snapshot &amp; Availability Verified</AlertTitle>
          </div>
          <AlertDescription>
            Component snapshots stay preserved even if master catalogue metadata changes later. Zero
            pricing data is exposed.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Saved Components ({build.totalQuantity})</CardTitle>
          <CardDescription>
            Stored hardware specification snapshots paired with live selected-shop stock checks.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {build.items.map((item) => {
            const snap = item.snapshot;
            const brand = typeof snap.brand === "string" ? snap.brand : "Component";
            const modelName = typeof snap.modelName === "string" ? snap.modelName : "Saved Part";
            const catName = typeof snap.categoryName === "string" ? snap.categoryName : "Hardware";
            const skuCode = typeof snap.skuCode === "string" ? snap.skuCode : "";
            const selectable = item.liveAvailability ? item.liveAvailability.selectable : true;

            return (
              <div
                key={item.id}
                className="flex flex-col gap-2 rounded-xl border border-border bg-surface-elevated p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <Cpu
                    className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">{catName}</p>
                    <p className="truncate text-sm font-semibold text-foreground">
                      {brand} {modelName}
                    </p>
                    {skuCode ? (
                      <p className="font-mono text-[11px] text-muted-foreground">{skuCode}</p>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="neutral" className="font-mono">
                    Qty {item.quantity}
                  </Badge>
                  {item.liveAvailability ? (
                    <Badge variant={selectable ? "success" : "error"}>
                      {item.liveAvailability.status.replace(/_/g, " ")}
                    </Badge>
                  ) : null}
                  {item.masterUpdatedSinceSnapshot ? (
                    <Badge variant="warning">Catalogue Updated</Badge>
                  ) : null}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <CompatibilityReportPanel
        savedReport={build.compatibilityReport}
        estimatedLoadWatts={build.estimatedLoadWatts}
        recommendedPsuWatts={build.recommendedPsuWatts}
      />
    </div>
  );
}
