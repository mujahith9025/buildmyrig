"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Cpu,
  ExternalLink,
  History,
  Lock,
  MapPin,
  MessageSquare,
  Phone,
  RefreshCw,
  Store,
  Zap,
} from "lucide-react";
import { useCallback, useState } from "react";
import { CustomerStatusTimeline } from "@/components/customer/customer-status-timeline";
import { WhatsAppHandoffPanel } from "@/components/customer/whatsapp-handoff-panel";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLiveNotifications } from "@/hooks/use-live-notifications";
import { buildComponentSpecSections } from "@/lib/catalogue/spec-sections";
import { PURCHASE_TIMEFRAME_LABELS, type PurchaseTimeframe } from "@/lib/validation/build-summary";
import type { PublicComponentDto } from "@/services/catalogue.service";
import type { CustomerEnquiryDetailDto } from "@/services/enquiry.service";
import type { EnquiryWhatsAppHandoffDto } from "@/services/whatsapp.service";

interface EnquiryDetailClientProps {
  enquiry: CustomerEnquiryDetailDto;
  initialHandoff: EnquiryWhatsAppHandoffDto;
  justSubmitted?: boolean;
}

function itemToPublicSpecDto(item: CustomerEnquiryDetailDto["items"][number]): PublicComponentDto {
  return {
    id: item.id,
    slug: item.skuCode,
    skuCode: item.skuCode,
    brand: item.brand,
    modelName: item.modelName,
    shortSpecSummary: null,
    description: null,
    warrantyText: null,
    category: {
      id: item.categoryId ?? item.categorySlug,
      slug: item.categorySlug,
      name: item.categoryName,
    },
    socket: null,
    ddrGeneration: null,
    formFactor: null,
    tdpWatts: null,
    peakWatts: null,
    wattageRating: null,
    hasIgpu: null,
    lengthMm: null,
    heightMm: null,
    specs: item.specsSnapshot,
    compatibilityReadiness: { ready: true, missingAttributes: [] },
    primaryImageUrl: item.primaryImageUrl,
    images: [],
    shopAvailability: null,
  };
}

export function EnquiryDetailClient({
  enquiry: initialEnquiry,
  initialHandoff,
  justSubmitted = false,
}: EnquiryDetailClientProps) {
  const [enquiry, setEnquiry] = useState<CustomerEnquiryDetailDto>(initialEnquiry);
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const refreshEnquiry = useCallback(async () => {
    setRefreshing(true);
    setRefreshError(null);
    try {
      const res = await fetch(`/api/v1/enquiries/${enquiry.id}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: CustomerEnquiryDetailDto;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setRefreshError(json.error?.message ?? "Unable to refresh enquiry updates right now.");
        return;
      }
      setEnquiry(json.data);
    } catch {
      setRefreshError("Network issue while refreshing enquiry status.");
    } finally {
      setRefreshing(false);
    }
  }, [enquiry.id]);

  const { transportMode } = useLiveNotifications({
    pollIntervalMs: 20_000,
    onRemoteUpdate: () => {
      void refreshEnquiry();
    },
  });

  async function handleCopyRef() {
    try {
      await navigator.clipboard.writeText(enquiry.enquiryNo);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  const req = enquiry.customerRequirements;
  const timeframeLabel =
    req.expectedPurchaseTimeframe && req.expectedPurchaseTimeframe in PURCHASE_TIMEFRAME_LABELS
      ? PURCHASE_TIMEFRAME_LABELS[req.expectedPurchaseTimeframe as PurchaseTimeframe]
      : null;

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild className="-ml-3 min-h-11">
          <Link href="/my-enquiries">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to My Enquiries</span>
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="info" className="text-[11px]">
            {transportMode === "realtime" ? "Realtime Active" : "Auto-Refresh"}
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={refreshing}
            onClick={() => void refreshEnquiry()}
            className="min-h-11"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Check Updates</span>
          </Button>
          {enquiry.buildId ? (
            <Button variant="outline" size="sm" asChild className="min-h-11">
              <Link href={`/my-builds/${enquiry.buildId}`}>View Original Build</Link>
            </Button>
          ) : null}
        </div>
      </div>

      {refreshError ? (
        <Alert variant="error">
          <AlertTitle>Refresh Issue</AlertTitle>
          <AlertDescription className="text-xs">{refreshError}</AlertDescription>
        </Alert>
      ) : null}

      {justSubmitted ? (
        <Alert variant="success" data-testid="enquiry-created-banner">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>PC Build Enquiry Created Successfully</AlertTitle>
          <AlertDescription>
            Your validated build snapshot has been recorded under reference{" "}
            <strong className="font-mono">{enquiry.enquiryNo}</strong>. {enquiry.whatsappNotice}
          </AlertDescription>
        </Alert>
      ) : null}

      {/* A. Enquiry Details Header */}
      <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={enquiry.status} />
              <StatusBadge status={enquiry.compatibilityStatus} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <h1
                data-testid="enquiry-reference-no"
                className="font-mono text-2xl font-bold tracking-tight sm:text-3xl"
              >
                {enquiry.enquiryNo}
              </h1>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyRef()}
                className="min-h-10"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copied ? "Copied" : "Copy ID"}</span>
              </Button>
            </div>
            <p className="text-sm font-medium text-foreground">{enquiry.buildName}</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Enquiry status stages are recorded and updated by the selected shop team.</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Selected Shop</p>
            <p className="mt-1 font-semibold text-foreground">{enquiry.shopPublicDetails.name}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Enquiry Created</p>
            <p className="mt-1 flex items-center gap-1 font-medium text-foreground">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>{new Date(enquiry.createdAt).toLocaleString()}</span>
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Last Updated</p>
            <p className="mt-1 flex items-center gap-1 font-medium text-foreground">
              <Clock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>{new Date(enquiry.updatedAt).toLocaleString()}</span>
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Estimated System Load</p>
            <p className="mt-1 font-mono font-semibold text-foreground">
              {enquiry.estimatedLoadWatts} W
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Recommended PSU</p>
            <p className="mt-1 flex items-center gap-1 font-mono font-semibold text-primary">
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{enquiry.recommendedPsuWatts} W+</span>
            </p>
          </div>
        </div>
      </section>

      {/* Customer Status Progress Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <History className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Enquiry Progress &amp; Timeline</span>
          </CardTitle>
          <CardDescription>
            Customer-visible progress recorded across submission, WhatsApp initiation, and shop
            follow-up.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CustomerStatusTimeline
            currentStatus={enquiry.status}
            statusHistory={enquiry.statusHistory}
          />
        </CardContent>
      </Card>

      {/* Phase 24 Interactive WhatsApp Click-to-Chat Handoff */}
      <WhatsAppHandoffPanel
        enquiryId={enquiry.id}
        enquiryNo={enquiry.enquiryNo}
        initialHandoff={initialHandoff}
        onEnquiryUpdated={setEnquiry}
      />

      {/* Shop + Requirements Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Store className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Selected Shop Public Details</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs sm:text-sm">
            <p className="font-semibold text-foreground">{enquiry.shopPublicDetails.name}</p>
            <p className="flex items-center gap-1 text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {enquiry.shopPublicDetails.addressLine1}, {enquiry.shopPublicDetails.city},{" "}
                {enquiry.shopPublicDetails.state} {enquiry.shopPublicDetails.pincode}
              </span>
            </p>
            {enquiry.shopPublicDetails.contactPhone ? (
              <p className="flex items-center gap-1 text-foreground">
                <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>{enquiry.shopPublicDetails.contactPhone}</span>
              </p>
            ) : null}
            {enquiry.shopPublicDetails.slug ? (
              <Button variant="outline" size="sm" asChild className="min-h-10">
                <Link href={`/shops/${enquiry.shopPublicDetails.slug}`}>
                  <span>View Shop Profile</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Submitted Requirements &amp; Contact Snapshot</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs sm:text-sm">
            <p>
              <span className="text-muted-foreground">Contact:</span>{" "}
              <strong className="text-foreground">
                {enquiry.customerContactSnapshot.fullName}
              </strong>{" "}
              ({enquiry.customerContactSnapshot.phone} &middot;{" "}
              {enquiry.customerContactSnapshot.email})
            </p>
            {req.intendedUsage ? (
              <p>
                <span className="text-muted-foreground">Intended Usage:</span> {req.intendedUsage}
              </p>
            ) : null}
            {req.gamingRequirements ? (
              <p>
                <span className="text-muted-foreground">Gaming:</span> {req.gamingRequirements}
              </p>
            ) : null}
            {req.preferredSoftware ? (
              <p>
                <span className="text-muted-foreground">Software:</span> {req.preferredSoftware}
              </p>
            ) : null}
            {req.targetPerformance ? (
              <p>
                <span className="text-muted-foreground">Target Performance:</span>{" "}
                {req.targetPerformance}
              </p>
            ) : null}
            {timeframeLabel ? (
              <p>
                <span className="text-muted-foreground">Purchase Timeframe:</span> {timeframeLabel}
              </p>
            ) : null}
            {req.additionalNotes ? (
              <p>
                <span className="text-muted-foreground">Notes:</span> {req.additionalNotes}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Frozen Component Snapshots + Expandable Technical Specifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Submitted Hardware Snapshot ({enquiry.items.length} line items)</span>
          </CardTitle>
          <CardDescription>
            Frozen hardware specification snapshot at time of enquiry submission. Zero pricing
            shown.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {enquiry.items.map((item) => {
            const sections = buildComponentSpecSections(itemToPublicSpecDto(item));
            return (
              <div
                key={item.id}
                className="rounded-xl border border-border bg-surface-elevated p-3.5 text-xs"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {item.categoryName}
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      {item.brand} {item.modelName}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      SKU: {item.skuCode}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="neutral" className="font-mono">
                      Qty {item.quantity}
                    </Badge>
                    <Badge variant="success">{item.availabilityAtSubmit.replace(/_/g, " ")}</Badge>
                  </div>
                </div>

                {sections.length > 0 ? (
                  <details className="mt-2.5 rounded-lg border border-border/70 bg-surface px-3 py-2">
                    <summary className="flex min-h-11 cursor-pointer items-center justify-between font-medium text-foreground">
                      <span>Technical Specifications</span>
                      <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    </summary>
                    <div className="mt-2 grid grid-cols-1 gap-2 border-t border-border/60 pt-2 sm:grid-cols-2">
                      {sections.map((s) => (
                        <div key={s.title} className="space-y-1">
                          <p className="font-semibold text-foreground">{s.title}</p>
                          {s.rows.map((r) => (
                            <p key={r.label} className="text-[11px] text-muted-foreground">
                              {r.label}:{" "}
                              <span className="font-mono text-foreground">{r.value}</span>
                            </p>
                          ))}
                        </div>
                      ))}
                    </div>
                  </details>
                ) : null}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Customer-Visible Recorded Activity Log */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Customer-Visible Activity Events</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-xs">
          {enquiry.activities.length === 0 ? (
            <p className="text-muted-foreground">No visible activity events recorded yet.</p>
          ) : (
            enquiry.activities.map((act) => (
              <div
                key={act.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-surface-elevated px-3 py-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="neutral" className="font-mono text-[10px]">
                    {act.activityType}
                  </Badge>
                  <span className="text-foreground">{act.description}</span>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {new Date(act.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
