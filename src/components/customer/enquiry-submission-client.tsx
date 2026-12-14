"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cpu,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  ShieldAlert,
  ShieldCheck,
  Store,
  UserCheck,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildComponentSpecSections } from "@/lib/catalogue/spec-sections";
import { PURCHASE_TIMEFRAME_LABELS, type PurchaseTimeframe } from "@/lib/validation/build-summary";
import type { PublicComponentDto } from "@/services/catalogue.service";
import type {
  FinalBuildSummaryDto,
  SummaryHardwareItemDto,
} from "@/services/build-summary.service";

interface EnquirySubmissionClientProps {
  initialSummary: FinalBuildSummaryDto;
}

function toSpecPublicDto(item: SummaryHardwareItemDto): PublicComponentDto {
  return {
    id: item.componentId ?? item.buildItemId,
    slug: item.componentId ?? item.buildItemId,
    skuCode: item.skuCode,
    brand: item.brand,
    modelName: item.modelName,
    shortSpecSummary: null,
    description: null,
    warrantyText: null,
    category: {
      id: item.categoryId,
      slug: item.categorySlug,
      name: item.categoryName,
    },
    socket: item.socket,
    ddrGeneration: item.ddrGeneration,
    formFactor: item.formFactor,
    tdpWatts: item.tdpWatts,
    peakWatts: null,
    wattageRating: item.wattageRating,
    hasIgpu: item.hasIgpu,
    lengthMm: item.lengthMm,
    heightMm: item.heightMm,
    specs: item.specs,
    compatibilityReadiness: { ready: true, missingAttributes: [] },
    primaryImageUrl: item.primaryImageUrl,
    images: [],
    shopAvailability: null,
  };
}

export function EnquirySubmissionClient({ initialSummary }: EnquirySubmissionClientProps) {
  const router = useRouter();
  const [summary] = useState<FinalBuildSummaryDto>(initialSummary);
  const [idempotencyKey] = useState<string>(() => `enq_${crypto.randomUUID()}`);
  const [acknowledgeManualReview, setAcknowledgeManualReview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const req = summary.requirements;
  const timeframeLabel =
    req.expectedPurchaseTimeframe && req.expectedPurchaseTimeframe in PURCHASE_TIMEFRAME_LABELS
      ? PURCHASE_TIMEFRAME_LABELS[req.expectedPurchaseTimeframe as PurchaseTimeframe]
      : null;

  const isDisabled =
    !summary.validation.canPrepareSnapshot ||
    (summary.validation.requiresManualReviewAcknowledgement && !acknowledgeManualReview);

  async function handleSubmitEnquiry() {
    if (isDisabled || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/v1/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buildId: summary.build.id,
          idempotencyKey,
          expectedVersion: summary.build.version,
          acknowledgeManualReview,
          requirements: req,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: { enquiry: { id: string; enquiryNo: string }; idempotentReplay: boolean };
      };

      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(
          json.error?.message ??
            "Unable to submit enquiry. Your build and requirements are preserved—please review any errors and retry.",
        );
        return;
      }

      router.push(`/my-enquiries/${json.data.enquiry.id}?submitted=1`);
    } catch {
      setErrorMsg(
        "Network interruption during submission. Retrying safely reuses your submission key without creating duplicates.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 pb-24 md:pb-8">
      {/* Header Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild className="-ml-3 min-h-11">
          <Link href={`/my-builds/${summary.build.id}/summary`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Build Summary</span>
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild className="min-h-11">
          <Link href={`/builder?buildId=${summary.build.id}`}>Edit Components</Link>
        </Button>
      </div>

      {/* Intro Heading */}
      <section className="space-y-2 rounded-2xl border border-border bg-surface p-5 sm:p-7">
        <Badge variant="primary">Stage 5 · Enquiry Submission</Badge>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Confirm &amp; Submit PC Build Enquiry
        </h1>
        <p className="text-xs text-muted-foreground sm:text-sm">
          Submitting creates a persistent enquiry reference with status <strong>New</strong> and
          freezes your build snapshot for {summary.shopReview.shop?.name ?? "your chosen shop"}. No
          prices are computed or shown, and WhatsApp will not be sent automatically.
        </p>
      </section>

      {errorMsg ? (
        <Alert variant="error">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Enquiry Submission Blocked</AlertTitle>
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      {summary.validation.blockingErrors.length > 0 ? (
        <Alert variant="error">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Resolve Blocking Issues Before Submitting</AlertTitle>
          <AlertDescription>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
              {summary.validation.blockingErrors.map((err, i) => (
                <li key={`${err.code}-${i}`}>
                  <strong>{err.title}:</strong> {err.message}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      {/* 1. Customer & Shop Review Grid (Single Column Mobile) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Customer Information</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs sm:text-sm">
            <p>
              <span className="text-muted-foreground">Name:</span>{" "}
              <strong className="text-foreground">
                {summary.effectiveContact.fullName || "Missing"}
              </strong>
            </p>
            <p>
              <span className="text-muted-foreground">Phone:</span>{" "}
              <strong className="font-mono text-foreground">
                {summary.effectiveContact.phone || "Missing"}
              </strong>
            </p>
            <p>
              <span className="text-muted-foreground">Email:</span>{" "}
              <strong className="text-foreground">
                {summary.effectiveContact.email || "Missing"}
              </strong>
            </p>
            {summary.effectiveContact.city || summary.effectiveContact.pincode ? (
              <p>
                <span className="text-muted-foreground">Location:</span>{" "}
                <strong className="text-foreground">
                  {[summary.effectiveContact.city, summary.effectiveContact.pincode]
                    .filter(Boolean)
                    .join(" - ")}
                </strong>
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Store className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Selected Shop</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs sm:text-sm">
            {summary.shopReview.shop ? (
              <>
                <p className="text-base font-semibold text-foreground">
                  {summary.shopReview.shop.name}
                </p>
                <p className="flex items-center gap-1 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {summary.shopReview.shop.addressLine1}, {summary.shopReview.shop.city},{" "}
                    {summary.shopReview.shop.state} - {summary.shopReview.shop.pincode}
                  </span>
                </p>
                <p className="flex items-center gap-1 text-foreground">
                  <Phone
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>{summary.shopReview.shop.contactPhone}</span>
                </p>
              </>
            ) : (
              <p className="text-error">Selected shop is unavailable or suspended.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 2. PC Configuration & Compatibility Summary */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{summary.build.name}</span>
              </CardTitle>
              <CardDescription className="font-mono text-xs">
                Build Ref: {summary.build.id}
              </CardDescription>
            </div>
            <Badge
              variant={
                summary.evaluation.overallOutcome === "COMPATIBLE"
                  ? "success"
                  : summary.evaluation.overallOutcome === "INCOMPATIBLE"
                    ? "error"
                    : "warning"
              }
            >
              {summary.evaluation.overallOutcome}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface-elevated p-3">
              <p className="text-muted-foreground">Estimated System Power</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-foreground">
                {summary.evaluation.estimatedLoadWatts} W
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface-elevated p-3">
              <p className="text-muted-foreground">Recommended PSU Tier</p>
              <p className="mt-0.5 flex items-center gap-1 font-mono text-sm font-bold text-primary">
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{summary.evaluation.recommendedPsuWatts} W+</span>
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {summary.categoryGroups.flatMap((group) =>
              group.items.map((item) => {
                const topSpecs = buildComponentSpecSections(toSpecPublicDto(item))[1]?.rows.slice(
                  0,
                  4,
                );
                return (
                  <div
                    key={item.buildItemId}
                    className="rounded-xl border border-border bg-surface-elevated p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-medium text-muted-foreground">
                          {group.categoryName}
                        </p>
                        <p className="text-sm font-semibold text-foreground">
                          {item.brand} {item.modelName}
                        </p>
                      </div>
                      <Badge variant="neutral" className="font-mono">
                        Qty {item.quantity}
                      </Badge>
                    </div>
                    {topSpecs && topSpecs.length > 0 ? (
                      <p className="mt-1.5 text-[11px] text-muted-foreground">
                        {topSpecs.map((r) => `${r.label}: ${r.value}`).join(" · ")}
                      </p>
                    ) : null}
                  </div>
                );
              }),
            )}
          </div>
        </CardContent>
      </Card>

      {/* 3. Submitted Customer Requirements */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Customer Requirements Summary</span>
            </CardTitle>
            <Button variant="ghost" size="sm" asChild className="min-h-10">
              <Link href={`/my-builds/${summary.build.id}/summary#customer-requirements-form`}>
                Modify Notes
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-xs sm:text-sm">
          {req.intendedUsage ? (
            <p>
              <span className="text-muted-foreground">Intended Usage:</span> {req.intendedUsage}
            </p>
          ) : null}
          {req.preferredSoftware || req.workloadRequirements ? (
            <p>
              <span className="text-muted-foreground">Software / Workload:</span>{" "}
              {[req.preferredSoftware, req.workloadRequirements].filter(Boolean).join(" · ")}
            </p>
          ) : null}
          {req.targetPerformance || req.gamingRequirements ? (
            <p>
              <span className="text-muted-foreground">Performance / Gaming:</span>{" "}
              {[req.targetPerformance, req.gamingRequirements].filter(Boolean).join(" · ")}
            </p>
          ) : null}
          {timeframeLabel ? (
            <p>
              <span className="text-muted-foreground">Purchase Timeframe:</span> {timeframeLabel}
            </p>
          ) : null}
          {req.additionalNotes ? (
            <p>
              <span className="text-muted-foreground">Additional Notes:</span> {req.additionalNotes}
            </p>
          ) : null}
          {!req.intendedUsage &&
          !req.preferredSoftware &&
          !req.workloadRequirements &&
          !req.targetPerformance &&
          !req.gamingRequirements &&
          !timeframeLabel &&
          !req.additionalNotes ? (
            <p className="text-muted-foreground">
              No custom requirement notes supplied. Standard build configuration will be submitted.
            </p>
          ) : null}
        </CardContent>
      </Card>

      {/* 4. Manual Review Acknowledgement & Submit Button */}
      <Card>
        <CardContent className="space-y-4 pt-6">
          {summary.validation.requiresManualReviewAcknowledgement ? (
            <Alert variant="warning">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>
                Manual Shop Technician Review Items ({summary.validation.manualReviewItems.length})
              </AlertTitle>
              <AlertDescription className="space-y-2">
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                  {summary.validation.manualReviewItems.map((m, idx) => (
                    <li key={`${m.code}-${idx}`}>
                      <strong>{m.title}:</strong> {m.message}
                    </li>
                  ))}
                </ul>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-warning/30 bg-surface p-2.5 text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={acknowledgeManualReview}
                    onChange={(e) => setAcknowledgeManualReview(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0"
                  />
                  <span>
                    I acknowledge these advisories / missing specification items for shop review
                    during follow-up.
                  </span>
                </label>
              </AlertDescription>
            </Alert>
          ) : (
            <Alert variant="success">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>Validated &amp; Ready for Submission</AlertTitle>
              <AlertDescription>
                All hardware, shop status, and contact validations passed with zero commercial
                prices exposed.
              </AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button variant="outline" asChild className="min-h-11 sm:w-auto">
              <Link href={`/my-builds/${summary.build.id}/summary`}>Review Summary Again</Link>
            </Button>
            <Button
              type="button"
              loading={submitting}
              disabled={isDisabled}
              onClick={() => void handleSubmitEnquiry()}
              data-testid="submit-enquiry-button"
              className="min-h-12 flex-1"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Create &amp; Submit Enquiry</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Sticky Mobile Bottom CTA — positioned cleanly above MobileBuildDock */}
      <div className="fixed inset-x-3 bottom-[98px] z-30 rounded-2xl border border-border bg-surface/95 px-4 py-2.5 shadow-lg backdrop-blur-md sm:bottom-4 md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-foreground">{summary.build.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {summary.shopReview.shop?.name ?? "Shop Check Required"}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            loading={submitting}
            disabled={isDisabled}
            onClick={() => void handleSubmitEnquiry()}
            className="min-h-11 shrink-0"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Submit Enquiry</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
