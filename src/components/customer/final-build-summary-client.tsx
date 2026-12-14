"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Edit3,
  FileCheck2,
  MapPin,
  MessageSquare,
  Phone,
  Save,
  ShieldAlert,
  ShieldCheck,
  Store,
  UserCheck,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { CompatibilityReportPanel } from "@/components/customer/compatibility-report-panel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { buildComponentSpecSections } from "@/lib/catalogue/spec-sections";
import {
  BUILD_READINESS_META,
  EXPECTED_PURCHASE_TIMEFRAMES,
  PURCHASE_TIMEFRAME_LABELS,
  type PurchaseTimeframe,
} from "@/lib/validation/build-summary";
import type { PublicComponentDto } from "@/services/catalogue.service";
import type {
  FinalBuildSummaryDto,
  SummaryHardwareItemDto,
} from "@/services/build-summary.service";

interface FinalBuildSummaryClientProps {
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

export function FinalBuildSummaryClient({ initialSummary }: FinalBuildSummaryClientProps) {
  const [summary, setSummary] = useState<FinalBuildSummaryDto>(initialSummary);

  // Customer requirements form state (Section 5)
  const [intendedUsage, setIntendedUsage] = useState(
    initialSummary.requirements.intendedUsage ?? "",
  );
  const [gamingRequirements, setGamingRequirements] = useState(
    initialSummary.requirements.gamingRequirements ?? "",
  );
  const [preferredSoftware, setPreferredSoftware] = useState(
    initialSummary.requirements.preferredSoftware ?? "",
  );
  const [workloadRequirements, setWorkloadRequirements] = useState(
    initialSummary.requirements.workloadRequirements ?? "",
  );
  const [targetPerformance, setTargetPerformance] = useState(
    initialSummary.requirements.targetPerformance ?? "",
  );
  const [monitorPreferences, setMonitorPreferences] = useState(
    initialSummary.requirements.monitorPreferences ?? "",
  );
  const [specialRequirements, setSpecialRequirements] = useState(
    initialSummary.requirements.specialRequirements ?? "",
  );
  const [additionalNotes, setAdditionalNotes] = useState(
    initialSummary.requirements.additionalNotes ?? "",
  );
  const [expectedPurchaseTimeframe, setExpectedPurchaseTimeframe] = useState<string>(
    initialSummary.requirements.expectedPurchaseTimeframe ?? "",
  );

  // Customer prefilled contact state (Section 6)
  const [editingContact, setEditingContact] = useState(!summary.effectiveContact.isContactComplete);
  const [contactName, setContactName] = useState(initialSummary.effectiveContact.fullName);
  const [contactPhone, setContactPhone] = useState(initialSummary.effectiveContact.phone);
  const [contactEmail, setContactEmail] = useState(initialSummary.effectiveContact.email);
  const [contactCity, setContactCity] = useState(initialSummary.effectiveContact.city ?? "");
  const [contactPincode, setContactPincode] = useState(
    initialSummary.effectiveContact.pincode ?? "",
  );

  const [acknowledgeManualReview, setAcknowledgeManualReview] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<"save" | "prepare" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const readinessMeta = BUILD_READINESS_META[summary.validation.readinessStatus];

  function buildPayload(prepareSnapshot: boolean) {
    return {
      expectedVersion: summary.build.version,
      prepareSnapshot,
      acknowledgeManualReview,
      requirements: {
        intendedUsage: intendedUsage.trim() || null,
        gamingRequirements: gamingRequirements.trim() || null,
        preferredSoftware: preferredSoftware.trim() || null,
        workloadRequirements: workloadRequirements.trim() || null,
        targetPerformance: targetPerformance.trim() || null,
        monitorPreferences: monitorPreferences.trim() || null,
        specialRequirements: specialRequirements.trim() || null,
        additionalNotes: additionalNotes.trim() || null,
        expectedPurchaseTimeframe: (expectedPurchaseTimeframe as PurchaseTimeframe) || null,
        contactOverride: {
          fullName: contactName.trim(),
          phone: contactPhone.trim(),
          email: contactEmail.trim(),
          city: contactCity.trim() || null,
          pincode: contactPincode.trim() || null,
        },
      },
    };
  }

  async function handlePersist(prepareSnapshot: boolean) {
    setSubmittingAction(prepareSnapshot ? "prepare" : "save");
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch(`/api/v1/builder/builds/${summary.build.id}/prepare`, {
        method: prepareSnapshot ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(prepareSnapshot)),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: { summary: FinalBuildSummaryDto; prepared: boolean };
      };

      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(
          json.error?.message ??
            (prepareSnapshot
              ? "Unable to prepare final build snapshot. Review blocking errors below."
              : "Unable to save customer requirements."),
        );
        return;
      }

      setSummary(json.data.summary);
      setEditingContact(!json.data.summary.effectiveContact.isContactComplete);
      setStatusMsg(
        json.data.prepared
          ? "Final build snapshot validated and stored for Stage 5 enquiry submission."
          : "Customer requirements and contact preferences saved cleanly.",
      );
    } catch {
      setErrorMsg(
        "Network interruption while saving. Your typed notes remain in the form—retry once connected.",
      );
    } finally {
      setSubmittingAction(null);
    }
  }

  return (
    <div className="space-y-6 pb-24 md:pb-8">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild className="-ml-3 min-h-11">
          <Link href={`/my-builds/${summary.build.id}`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Build Details</span>
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild className="min-h-11">
          <Link href={`/builder?buildId=${summary.build.id}`}>
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            <span>Edit in PC Builder</span>
          </Link>
        </Button>
      </div>

      {/* Clear Notice: Preparing does NOT transmit an enquiry yet */}
      <Alert variant="info">
        <FileCheck2 className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>Build Summary &amp; Enquiry Preparation Stage</AlertTitle>
        <AlertDescription>{summary.enquiryNotice}</AlertDescription>
      </Alert>

      {/* A. Build Header & Submission Readiness */}
      <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={readinessMeta.badgeVariant} data-testid="build-readiness-badge">
                {readinessMeta.label}
              </Badge>
              {summary.build.purposeLabel ? (
                <Badge variant="primary">{summary.build.purposeLabel}</Badge>
              ) : null}
              <Badge variant="neutral" className="font-mono">
                v{summary.build.version}
              </Badge>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {summary.build.name}
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">{readinessMeta.description}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Build ID</p>
            <p className="mt-1 truncate font-mono font-semibold text-foreground">
              {summary.build.id}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Selected Categories</p>
            <p className="mt-1 font-semibold text-foreground">
              {summary.overview.totalSelectedCategories} categories (
              {summary.overview.totalComponentUnits} units)
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Created Date</p>
            <p className="mt-1 flex items-center gap-1 font-medium text-foreground">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>{new Date(summary.build.createdAt).toLocaleDateString()}</span>
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Last Updated</p>
            <p className="mt-1 font-medium text-foreground">
              {new Date(summary.build.updatedAt).toLocaleString()}
            </p>
          </div>
        </div>

        {/* Configuration Overview Strip */}
        <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          <div className="rounded-lg border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Core Slots Complete</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-foreground">
              {summary.overview.completedCoreSteps} / {summary.overview.totalCoreSteps}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Optional Categories</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-foreground">
              {summary.overview.optionalCategoriesSelected}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Est. System Load</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-foreground">
              {summary.evaluation.estimatedLoadWatts} W
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Recommended PSU</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-primary">
              {summary.evaluation.recommendedPsuWatts > 0
                ? `${summary.evaluation.recommendedPsuWatts} W+`
                : "Pending"}
            </p>
          </div>
        </div>

        {summary.overview.missingRequiredCategories.length > 0 ? (
          <Alert variant="warning">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Missing Required Core Categories</AlertTitle>
            <AlertDescription>
              Missing: {summary.overview.missingRequiredCategories.join(", ")}.{" "}
              <Link
                href={`/builder?buildId=${summary.build.id}`}
                className="font-semibold underline"
              >
                Return to PC Builder
              </Link>{" "}
              to add remaining required components.
            </AlertDescription>
          </Alert>
        ) : null}
      </section>

      {/* B. Selected Shop Review Card */}
      <Card id="selected-shop-review">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                <Store className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Selected Shop Verification</span>
              </CardTitle>
              <CardDescription>
                Only public, verified details are shared; commercial prices remain hidden.
              </CardDescription>
            </div>
            <Badge variant={summary.shopReview.status === "ACTIVE" ? "success" : "error"}>
              {summary.shopReview.status === "ACTIVE"
                ? "Approved & Active"
                : summary.shopReview.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs sm:text-sm">
          {summary.shopReview.status !== "ACTIVE" ? (
            <Alert variant="error">
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>Cannot Prepare Enquiry for Current Shop</AlertTitle>
              <AlertDescription className="space-y-2">
                <p>{summary.shopReview.reason}</p>
                <Button size="sm" variant="outline" asChild className="min-h-10">
                  <Link href="/shops">Browse Active Approved Shops</Link>
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          {summary.shopReview.shop ? (
            <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface-elevated p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                {summary.shopReview.shop.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={summary.shopReview.shop.logoUrl}
                    alt={`${summary.shopReview.shop.name} logo`}
                    width={48}
                    height={48}
                    loading="lazy"
                    decoding="async"
                    className="h-12 w-12 shrink-0 rounded-lg border border-border object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-surface">
                    <Store className="h-5 w-5 text-primary" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <p className="text-base font-semibold text-foreground">
                    {summary.shopReview.shop.name}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {summary.shopReview.shop.addressLine1}, {summary.shopReview.shop.city},{" "}
                      {summary.shopReview.shop.state} - {summary.shopReview.shop.pincode}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                    <span className="flex items-center gap-1 text-foreground">
                      <Phone className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      {summary.shopReview.shop.contactPhone}
                    </span>
                    {summary.shopReview.shop.whatsappEnabled ? (
                      <Badge variant="success" className="text-[11px]">
                        WhatsApp Contact Enabled (Stage 5)
                      </Badge>
                    ) : null}
                  </div>
                </div>
              </div>
              <Button variant="outline" size="sm" asChild className="min-h-11 shrink-0">
                <Link href="/shops">Change Shop</Link>
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* C. Selected Hardware (Only Selected Categories Rendered) */}
      <Card id="selected-hardware-list">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <CardTitle>
                Selected Hardware ({summary.overview.totalComponentUnits} units)
              </CardTitle>
              <CardDescription>
                Showing selected categories only with live stock checks and collapsible
                specifications.
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild className="min-h-10">
              <Link href={`/builder?buildId=${summary.build.id}`}>Edit Components</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {summary.categoryGroups.length === 0 ? (
            <Alert variant="warning">
              <AlertTitle>No Components Selected</AlertTitle>
              <AlertDescription>
                Open the PC Builder to select hardware components before preparing this build.
              </AlertDescription>
            </Alert>
          ) : (
            summary.categoryGroups.map((group) => (
              <div key={group.categoryId} className="space-y-2.5">
                <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {group.categoryName}
                </h2>
                <div className="space-y-2.5">
                  {group.items.map((item) => {
                    const specSections = buildComponentSpecSections(toSpecPublicDto(item));
                    return (
                      <div
                        key={item.buildItemId}
                        className="rounded-xl border border-border bg-surface-elevated p-3.5"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="flex min-w-0 items-start gap-3">
                            {item.primaryImageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.primaryImageUrl}
                                alt={`${item.brand} ${item.modelName}`}
                                width={56}
                                height={56}
                                loading="lazy"
                                decoding="async"
                                className="h-14 w-14 shrink-0 rounded-lg border border-border object-cover"
                              />
                            ) : (
                              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-border bg-surface">
                                <Cpu className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                              </div>
                            )}
                            <div className="min-w-0 space-y-1">
                              <p className="text-sm font-semibold text-foreground">
                                {item.brand} {item.modelName}
                              </p>
                              <p className="font-mono text-[11px] text-muted-foreground">
                                SKU: {item.skuCode}
                              </p>
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                <Badge variant="neutral" className="font-mono text-[11px]">
                                  Qty {item.quantity}
                                </Badge>
                                <Badge
                                  variant={item.selectable ? "success" : "error"}
                                  className="text-[11px]"
                                >
                                  {item.availabilityStatus.replace(/_/g, " ")}
                                </Badge>
                                {item.masterUpdatedSinceSnapshot ? (
                                  <Badge variant="warning" className="text-[11px]">
                                    Catalogue Updated
                                  </Badge>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <Button variant="ghost" size="sm" asChild className="min-h-10 shrink-0">
                            <Link href={`/builder?buildId=${summary.build.id}`}>Replace</Link>
                          </Button>
                        </div>

                        <details className="mt-3 rounded-lg border border-border/70 bg-surface px-3 py-2">
                          <summary className="flex min-h-9 cursor-pointer items-center justify-between text-xs font-medium text-foreground">
                            <span>View Technical Specifications</span>
                            <ChevronDown
                              className="h-4 w-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                          </summary>
                          <div className="mt-2.5 grid grid-cols-1 gap-3 border-t border-border/60 pt-2.5 sm:grid-cols-2">
                            {specSections.map((sec) => (
                              <div key={sec.title} className="space-y-1 text-xs">
                                <p className="font-semibold text-foreground">{sec.title}</p>
                                <dl className="space-y-0.5">
                                  {sec.rows.map((r) => (
                                    <div key={r.label} className="flex justify-between gap-2">
                                      <dt className="text-muted-foreground">{r.label}:</dt>
                                      <dd className="text-right font-mono text-foreground">
                                        {r.value}
                                      </dd>
                                    </div>
                                  ))}
                                </dl>
                              </div>
                            ))}
                          </div>
                        </details>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* D. Compatibility & PSU Calculator Review (Reuses Phase 21 Panel) */}
      <CompatibilityReportPanel evaluation={summary.evaluation} />

      {/* E. Customer Requirements Form */}
      <Card id="customer-requirements-form">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Your Build &amp; Usage Requirements</span>
          </CardTitle>
          <CardDescription>
            All fields are optional—share target games, software, performance goals, or assembly
            preferences so the shop understands your goals. Preserved if you return to edit
            components.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="req-intended-usage" className="block text-sm font-medium">
                Intended PC Usage
              </label>
              <Input
                id="req-intended-usage"
                value={intendedUsage}
                onChange={(e) => setIntendedUsage(e.target.value)}
                maxLength={300}
                placeholder="e.g., 1440p AAA gaming & Unreal Engine compilation"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-purchase-timeframe" className="block text-sm font-medium">
                Expected Purchase Timeframe
              </label>
              <select
                id="req-purchase-timeframe"
                value={expectedPurchaseTimeframe}
                onChange={(e) => setExpectedPurchaseTimeframe(e.target.value)}
                className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm text-foreground"
              >
                <option value="">Select timeframe (optional)</option>
                {EXPECTED_PURCHASE_TIMEFRAMES.map((tf) => (
                  <option key={tf} value={tf}>
                    {PURCHASE_TIMEFRAME_LABELS[tf]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-gaming" className="block text-sm font-medium">
                Gaming Requirements
              </label>
              <Input
                id="req-gaming"
                value={gamingRequirements}
                onChange={(e) => setGamingRequirements(e.target.value)}
                maxLength={400}
                placeholder="e.g., Cyberpunk 2077, Valorant 240fps, MSFS"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-software" className="block text-sm font-medium">
                Preferred Software / Applications
              </label>
              <Input
                id="req-software"
                value={preferredSoftware}
                onChange={(e) => setPreferredSoftware(e.target.value)}
                maxLength={400}
                placeholder="e.g., DaVinci Resolve, Blender, Docker, Premiere Pro"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-workload" className="block text-sm font-medium">
                Workload Requirements
              </label>
              <Input
                id="req-workload"
                value={workloadRequirements}
                onChange={(e) => setWorkloadRequirements(e.target.value)}
                maxLength={400}
                placeholder="e.g., Multi-GPU inference, heavy VM memory workloads"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-target-perf" className="block text-sm font-medium">
                Target Performance Expectations
              </label>
              <Input
                id="req-target-perf"
                value={targetPerformance}
                onChange={(e) => setTargetPerformance(e.target.value)}
                maxLength={300}
                placeholder="e.g., Quiet acoustics under 60dB, 144Hz Ultra"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-monitor-prefs" className="block text-sm font-medium">
                Monitor Resolution &amp; Refresh-Rate Preferences
              </label>
              <Input
                id="req-monitor-prefs"
                value={monitorPreferences}
                onChange={(e) => setMonitorPreferences(e.target.value)}
                maxLength={240}
                placeholder="e.g., Dual 27-inch 1440p 165Hz IPS"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-special" className="block text-sm font-medium">
                Special Hardware Requirements
              </label>
              <Input
                id="req-special"
                value={specialRequirements}
                onChange={(e) => setSpecialRequirements(e.target.value)}
                maxLength={400}
                placeholder="e.g., BIOS flash needed for CPU, zero RGB cables, Wi-Fi 6E"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="req-notes" className="block text-sm font-medium">
              Additional Notes for Shop Technician
            </label>
            <textarea
              id="req-notes"
              rows={3}
              value={additionalNotes}
              onChange={(e) => setAdditionalNotes(e.target.value)}
              maxLength={600}
              placeholder="Assembly preferences, delivery vs local pickup preference, OS install preference..."
              className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm text-foreground"
            />
          </div>
        </CardContent>
      </Card>

      {/* F. Customer Contact Details (Prefilled from Authenticated Profile) */}
      <Card id="customer-contact-review">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Customer Contact Information</span>
              </CardTitle>
              <CardDescription>
                Prefilled from your verified profile. Review or adjust contact details for this
                build.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingContact((v) => !v)}
              className="min-h-10"
            >
              {editingContact ? "Done Editing" : "Update Contact Details"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!editingContact && summary.effectiveContact.isContactComplete ? (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface-elevated p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-muted-foreground">Full Name</p>
                <p className="mt-0.5 font-semibold text-foreground">{contactName}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Phone / WhatsApp</p>
                <p className="mt-0.5 font-mono font-semibold text-foreground">{contactPhone}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Email Address</p>
                <p className="mt-0.5 truncate font-semibold text-foreground">{contactEmail}</p>
              </div>
              <div>
                <p className="text-muted-foreground">City &amp; PIN</p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {[contactCity, contactPincode].filter(Boolean).join(" - ") || "Not specified"}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="contact-name" className="block text-sm font-medium">
                  Full Name *
                </label>
                <Input
                  id="contact-name"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="contact-phone" className="block text-sm font-medium">
                  Phone / WhatsApp Number *
                </label>
                <Input
                  id="contact-phone"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+919876543210"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="contact-email" className="block text-sm font-medium">
                  Email Address *
                </label>
                <Input
                  id="contact-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <label htmlFor="contact-city" className="block text-sm font-medium">
                    City
                  </label>
                  <Input
                    id="contact-city"
                    value={contactCity}
                    onChange={(e) => setContactCity(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="contact-pincode" className="block text-sm font-medium">
                    PIN Code
                  </label>
                  <Input
                    id="contact-pincode"
                    value={contactPincode}
                    onChange={(e) => setContactPincode(e.target.value)}
                    maxLength={6}
                  />
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* G. Final Validation & Snapshot Confirmation */}
      <Card id="final-confirmation-panel">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Pre-Enquiry Validation &amp; Confirmation Summary</span>
          </CardTitle>
          <CardDescription>
            Verify all validation checks and lock your snapshot for the Stage 5 WhatsApp &amp; shop
            enquiry step.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {errorMsg ? (
            <Alert variant="error">
              <AlertTitle>Action Blocked</AlertTitle>
              <AlertDescription>{errorMsg}</AlertDescription>
            </Alert>
          ) : null}

          {statusMsg ? (
            <Alert variant="success">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>Saved</AlertTitle>
              <AlertDescription>{statusMsg}</AlertDescription>
            </Alert>
          ) : null}

          {summary.validation.blockingErrors.length > 0 ? (
            <Alert variant="error">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>
                Blocking Validation Issues ({summary.validation.blockingErrors.length})
              </AlertTitle>
              <AlertDescription>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs">
                  {summary.validation.blockingErrors.map((err, idx) => (
                    <li key={`${err.code}-${idx}`}>
                      <strong>{err.title}:</strong> {err.message}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          ) : null}

          {summary.validation.manualReviewItems.length > 0 ? (
            <Alert variant="warning">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>
                Items Requiring Shop Review ({summary.validation.manualReviewItems.length})
              </AlertTitle>
              <AlertDescription className="space-y-2">
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                  {summary.validation.manualReviewItems.map((item, idx) => (
                    <li key={`${item.code}-${idx}`}>
                      <strong>{item.title}:</strong> {item.message}
                    </li>
                  ))}
                </ul>
                {summary.validation.requiresManualReviewAcknowledgement ? (
                  <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-warning/30 bg-surface p-2.5 text-xs text-foreground">
                    <input
                      type="checkbox"
                      checked={acknowledgeManualReview}
                      onChange={(e) => setAcknowledgeManualReview(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0"
                    />
                    <span>
                      I understand these hardware relationships or undocumented specs require final
                      shop technician confirmation before assembly.
                    </span>
                  </label>
                ) : null}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface-elevated p-4 text-xs sm:grid-cols-2">
            <div>
              <p className="text-muted-foreground">Receiving Shop (Stage 5)</p>
              <p className="mt-0.5 font-semibold text-foreground">
                {summary.shopReview.shop?.name ?? "None selected"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Prepared Snapshot Status</p>
              <p className="mt-0.5 font-semibold text-foreground">
                {summary.preparedSnapshot
                  ? `Snapshot Ready (${new Date(summary.preparedSnapshot.preparedAt).toLocaleString()})`
                  : "Not yet prepared"}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              loading={submittingAction === "save"}
              onClick={() => void handlePersist(false)}
              className="min-h-11 flex-1"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Save Requirements Draft</span>
            </Button>

            <Button
              type="button"
              loading={submittingAction === "prepare"}
              disabled={
                !summary.validation.canPrepareSnapshot ||
                (summary.validation.requiresManualReviewAcknowledgement && !acknowledgeManualReview)
              }
              onClick={() => void handlePersist(true)}
              data-testid="prepare-snapshot-button"
              className="min-h-11 flex-1"
            >
              <span>
                {summary.preparedSnapshot
                  ? "Refresh Prepared Enquiry Snapshot"
                  : "Confirm & Prepare Snapshot for Enquiry"}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          {summary.validation.canPrepareSnapshot ? (
            <Button variant="secondary" asChild className="min-h-11 w-full">
              <Link href={`/my-builds/${summary.build.id}/submit`}>
                <span>Continue to Final Enquiry Submission</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {/* Mobile Sticky Bottom Bar — positioned cleanly above MobileBuildDock */}
      <div className="fixed inset-x-3 bottom-[98px] z-30 rounded-2xl border border-border bg-surface/95 px-4 py-2.5 shadow-lg backdrop-blur-md sm:bottom-4 md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-foreground">{readinessMeta.label}</p>
            <p className="text-[11px] text-muted-foreground">
              {summary.overview.completedCoreSteps}/{summary.overview.totalCoreSteps} Core &middot;{" "}
              PSU {summary.evaluation.recommendedPsuWatts}W+
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            loading={submittingAction === "prepare"}
            disabled={
              !summary.validation.canPrepareSnapshot ||
              (summary.validation.requiresManualReviewAcknowledgement && !acknowledgeManualReview)
            }
            onClick={() => void handlePersist(true)}
            className="min-h-11 shrink-0"
          >
            <span>Prepare Snapshot</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
