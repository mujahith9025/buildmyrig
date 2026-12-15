"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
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
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  User,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { buildComponentSpecSections } from "@/lib/catalogue/spec-sections";
import { ENQUIRY_STATUS_LABELS } from "@/lib/enquiry/status-transitions";
import { PURCHASE_TIMEFRAME_LABELS, type PurchaseTimeframe } from "@/lib/validation/build-summary";
import {
  FOLLOW_UP_PRIORITIES,
  FOLLOW_UP_TYPE_LABELS,
  FOLLOW_UP_TYPES,
  type FollowUpPriority,
  type FollowUpType,
} from "@/lib/validation/follow-up";
import {
  COMMUNICATION_CHANNEL_LABELS,
  SHOP_COMMUNICATION_CHANNELS,
} from "@/lib/validation/shop-enquiry";
import type { PublicComponentDto } from "@/services/catalogue.service";
import type { ShopEnquiryDetailDto } from "@/services/shop-enquiry.service";
import type { EnquiryStatus } from "@/types/database.types";

function itemToPublicSpecDto(item: ShopEnquiryDetailDto["items"][number]): PublicComponentDto {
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
      id: item.categorySlug,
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

export function ShopEnquiryDetailClient({
  initialDetail,
}: {
  initialDetail: ShopEnquiryDetailDto;
}) {
  const [detail, setDetail] = useState<ShopEnquiryDetailDto>(initialDetail);
  const [copiedRef, setCopiedRef] = useState(false);

  const [selectedStatus, setSelectedStatus] = useState<EnquiryStatus>(initialDetail.status);
  const [statusReason, setStatusReason] = useState("");
  const [modalMode, setModalMode] = useState<"QUOTATION" | "CANCEL" | "REOPEN" | null>(null);
  const [modalReason, setModalReason] = useState("");
  const [modalQuotationRef, setModalQuotationRef] = useState(initialDetail.quotationRef ?? "");

  const [commChannel, setCommChannel] =
    useState<(typeof SHOP_COMMUNICATION_CHANNELS)[number]>("PHONE_CALL");
  const [commNote, setCommNote] = useState("");

  const [noteText, setNoteText] = useState("");
  const [quoteRef, setQuoteRef] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteText, setEditNoteText] = useState("");
  const [editNoteQuoteRef, setEditNoteQuoteRef] = useState("");
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);

  const [followUpDate, setFollowUpDate] = useState(
    initialDetail.nextFollowUpAt ? initialDetail.nextFollowUpAt.slice(0, 16) : "",
  );
  const [followUpType, setFollowUpType] = useState<FollowUpType>("CALL_CUSTOMER");
  const [followUpPriority, setFollowUpPriority] = useState<FollowUpPriority>("NORMAL");
  const [followUpNote, setFollowUpNote] = useState("");
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleScheduleTypedFollowUp() {
    if (!followUpDate) {
      setErrorMsg("Select a scheduled date & time before saving a follow-up.");
      return;
    }
    setLoadingAction("followup");
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/v1/shop/follow-ups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enquiryId: detail.id,
          followUpType,
          scheduledFor: new Date(followUpDate).toISOString(),
          priority: followUpPriority,
          note: followUpNote.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error?.message ?? "Unable to schedule follow-up.");
        return;
      }
      setFollowUpNote("");
      setSuccessMsg("Follow-up scheduled and added to your Shop Follow-Up Dashboard.");
      const detailRes = await fetch(`/api/v1/shop/enquiries/${detail.id}`, { cache: "no-store" });
      const detailJson = (await detailRes.json()) as {
        ok: boolean;
        data?: ShopEnquiryDetailDto;
      };
      if (detailRes.ok && detailJson.ok && detailJson.data) {
        setDetail(detailJson.data);
      }
    } catch {
      setErrorMsg("Network error while scheduling follow-up.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function runAction(payload: Record<string, unknown>, label: string, successText: string) {
    setLoadingAction(label);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/v1/shop/enquiries/${detail.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: ShopEnquiryDetailDto;
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Action could not be completed.");
        return;
      }
      setDetail(json.data);
      setSelectedStatus(json.data.status);
      setSuccessMsg(successText);
      if (payload.action === "ADD_NOTE") {
        setNoteText("");
        setQuoteRef("");
      }
      if (payload.action === "EDIT_NOTE") {
        setEditingNoteId(null);
        setEditNoteText("");
        setEditNoteQuoteRef("");
      }
      if (payload.action === "DELETE_NOTE") {
        setDeletingNoteId(null);
      }
      if (payload.action === "LOG_COMMUNICATION") {
        setCommNote("");
      }
      if (payload.action === "UPDATE_STATUS") {
        setStatusReason("");
        setModalMode(null);
        setModalReason("");
      }
    } catch {
      setErrorMsg("Network error while saving shop action.");
    } finally {
      setLoadingAction(null);
    }
  }

  function handleStatusSaveClick() {
    if (selectedStatus === detail.status) return;
    if (selectedStatus === "QUOTATION_SHARED") {
      setModalQuotationRef(detail.quotationRef ?? "");
      setModalReason(statusReason);
      setModalMode("QUOTATION");
      return;
    }
    if (selectedStatus === "CANCELLED") {
      setModalReason(statusReason);
      setModalMode("CANCEL");
      return;
    }
    if (detail.status === "CANCELLED" && selectedStatus === "UNDER_DISCUSSION") {
      setModalReason(statusReason);
      setModalMode("REOPEN");
      return;
    }
    void runAction(
      {
        action: "UPDATE_STATUS",
        toStatus: selectedStatus,
        expectedVersion: detail.version,
        reason: statusReason.trim() || undefined,
      },
      "status",
      `Enquiry status updated to ${ENQUIRY_STATUS_LABELS[selectedStatus]}.`,
    );
  }

  async function handleCopyRef() {
    try {
      await navigator.clipboard.writeText(detail.enquiryNo);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2500);
    } catch {
      setErrorMsg("Clipboard copy unavailable.");
    }
  }

  function handleOpenCustomerWhatsApp() {
    if (!detail.communication.whatsappToCustomerUrl) return;
    window.open(detail.communication.whatsappToCustomerUrl, "_blank", "noopener,noreferrer");
    void runAction(
      {
        action: "LOG_COMMUNICATION",
        communicationChannel: "WHATSAPP",
        reason: "Shop opened WhatsApp Click-to-Chat for customer outreach",
      },
      "comm-wa",
      "WhatsApp chat opened and outreach attempt recorded (delivery not auto-verified).",
    );
  }

  const availableStatuses: EnquiryStatus[] = [detail.status, ...detail.permittedNextStatuses];

  const req = detail.requirements;
  const timeframeLabel =
    req.expectedPurchaseTimeframe && req.expectedPurchaseTimeframe in PURCHASE_TIMEFRAME_LABELS
      ? PURCHASE_TIMEFRAME_LABELS[req.expectedPurchaseTimeframe as PurchaseTimeframe]
      : null;

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild className="-ml-3 min-h-11">
          <Link href="/shop/enquiries">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Shop Inbox</span>
          </Link>
        </Button>
        <Badge variant="neutral">{detail.permissions.memberRole} View</Badge>
      </div>

      {errorMsg ? (
        <Alert variant="error">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Action Error</AlertTitle>
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      {successMsg ? (
        <Alert variant="success">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Updated</AlertTitle>
          <AlertDescription>{successMsg}</AlertDescription>
        </Alert>
      ) : null}

      {/* A. Enquiry Information Header */}
      <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={detail.status} />
              <StatusBadge status={detail.compatibilityStatus} />
              {detail.purposeLabel ? <Badge variant="primary">{detail.purposeLabel}</Badge> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-2xl font-bold tracking-tight sm:text-3xl">
                {detail.enquiryNo}
              </h1>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyRef()}
                className="min-h-11"
              >
                {copiedRef ? (
                  <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedRef ? "Copied" : "Copy Ref"}</span>
              </Button>
            </div>
            <p className="text-sm font-medium text-foreground">{detail.buildName}</p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="font-mono">Revision v{detail.version}</span>
              {detail.quotationRef ? (
                <Badge variant="info" className="font-mono">
                  Quote Ref: {detail.quotationRef}
                </Badge>
              ) : null}
              {detail.permissions.canReopenCancelled ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setModalReason("");
                    setModalMode("REOPEN");
                  }}
                  className="min-h-11"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reopen Cancelled Enquiry</span>
                </Button>
              ) : null}
            </div>
            {detail.cancellationReason && detail.status === "CANCELLED" ? (
              <p className="rounded-lg border border-error/30 bg-error/5 px-2.5 py-1.5 text-xs text-foreground">
                Cancellation reason: {detail.cancellationReason}
              </p>
            ) : null}
            {detail.reopenReason && detail.reopenedAt ? (
              <p className="rounded-lg border border-info/30 bg-info/5 px-2.5 py-1.5 text-xs text-foreground">
                Reopened ({new Date(detail.reopenedAt).toLocaleDateString()}): {detail.reopenReason}
              </p>
            ) : null}
          </div>

          <div className="rounded-xl border border-border bg-surface-elevated p-3 text-xs sm:min-w-72">
            <p className="font-medium text-muted-foreground">Status Lifecycle Control</p>
            <div className="mt-2 flex gap-2">
              <select
                aria-label="Update enquiry status"
                value={selectedStatus}
                disabled={detail.permittedNextStatuses.length === 0}
                onChange={(e) => setSelectedStatus(e.target.value as EnquiryStatus)}
                className="min-h-10 flex-1 rounded-lg border border-input bg-surface px-2.5 text-xs text-foreground disabled:opacity-60"
              >
                {availableStatuses.map((st) => (
                  <option key={st} value={st}>
                    {ENQUIRY_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                size="sm"
                loading={loadingAction === "status"}
                disabled={
                  selectedStatus === detail.status || detail.permittedNextStatuses.length === 0
                }
                onClick={handleStatusSaveClick}
                className="min-h-10"
              >
                Save
              </Button>
            </div>
            <Input
              aria-label="Optional status change reason"
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              placeholder={
                selectedStatus === "CANCELLED"
                  ? "Cancellation reason required (min 5 chars)…"
                  : "Optional transition note…"
              }
              className="mt-2 min-h-11 text-xs"
            />
            {detail.permittedNextStatuses.length === 0 ? (
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {detail.status === "COMPLETED"
                  ? "Completed enquiries are finalized in the workflow."
                  : "No further transitions permitted for your role."}
              </p>
            ) : null}
            {!detail.permissions.canUpdateTerminalStatuses ? (
              <p className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  Staff role can log Contacted / Under Discussion; Manager/Owner handles Quotation,
                  Confirmed, Completed, Cancellation, or Reopening.
                </span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Created Date</p>
            <p className="mt-1 flex items-center gap-1 font-medium text-foreground">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>{new Date(detail.createdAt).toLocaleString()}</span>
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Last Updated</p>
            <p className="mt-1 font-medium text-foreground">
              {new Date(detail.updatedAt).toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Estimated System Load</p>
            <p className="mt-1 font-mono font-semibold text-foreground">
              {detail.estimatedLoadWatts} W
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3">
            <p className="text-muted-foreground">Recommended PSU</p>
            <p className="mt-1 flex items-center gap-1 font-mono font-semibold text-primary">
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{detail.recommendedPsuWatts} W+</span>
            </p>
          </div>
        </div>
      </section>

      {/* B & D Grid: Customer Information + Communication Actions + Follow-Up */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Customer Contact &amp; Requirements</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs sm:text-sm">
            {detail.customer.piiRedacted ? (
              <Alert variant="info">
                <Lock className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>Staff PII Redaction Active</AlertTitle>
                <AlertDescription>
                  Raw phone &amp; email are masked for Staff accounts. Ask a Shop Owner or Manager
                  to view full customer contact details or initiate direct outreach.
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-1.5">
              <p className="text-base font-semibold text-foreground">{detail.customer.fullName}</p>
              <p className="flex items-center gap-1.5 font-mono text-foreground">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <span>{detail.customer.phoneDisplay}</span>
              </p>
              <p className="flex items-center gap-1.5 text-foreground">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <span>{detail.customer.emailDisplay}</span>
              </p>
              {detail.customer.city || detail.customer.pincode ? (
                <p className="flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {[detail.customer.city, detail.customer.pincode].filter(Boolean).join(" - ")}
                  </span>
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5 border-t border-border pt-3 text-xs">
              <p className="font-semibold text-foreground">Customer Build Requirements</p>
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
              {req.workloadRequirements ? (
                <p>
                  <span className="text-muted-foreground">Workload:</span>{" "}
                  {req.workloadRequirements}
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
                  <span className="text-muted-foreground">Purchase Timeframe:</span>{" "}
                  {timeframeLabel}
                </p>
              ) : null}
              {req.additionalNotes ? (
                <p>
                  <span className="text-muted-foreground">Additional Notes:</span>{" "}
                  {req.additionalNotes}
                </p>
              ) : null}
              {!req.intendedUsage &&
              !req.gamingRequirements &&
              !req.preferredSoftware &&
              !req.additionalNotes &&
              !timeframeLabel ? (
                <p className="text-muted-foreground">No extra usage notes supplied.</p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageCircle className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Shop Communication &amp; Follow-Up Actions</span>
            </CardTitle>
            <CardDescription>{detail.communication.whatsappReplyDisclaimer}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="flex flex-col gap-2 sm:flex-row">
              {detail.communication.whatsappToCustomerUrl ? (
                <Button
                  type="button"
                  onClick={handleOpenCustomerWhatsApp}
                  loading={loadingAction === "comm-wa"}
                  className="min-h-11 flex-1"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Open Customer WhatsApp</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              ) : null}

              {detail.communication.telCustomerHref ? (
                <Button variant="outline" asChild className="min-h-11 flex-1">
                  <a
                    href={detail.communication.telCustomerHref}
                    onClick={() =>
                      void runAction(
                        {
                          action: "LOG_COMMUNICATION",
                          communicationChannel: "PHONE_CALL",
                        },
                        "comm-call",
                        "Phone call outreach logged.",
                      )
                    }
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    <span>Call Customer</span>
                  </a>
                </Button>
              ) : null}
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-surface-elevated p-3">
              <p className="font-semibold text-foreground">Log Customer Communication Channel</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  aria-label="Communication channel"
                  value={commChannel}
                  onChange={(e) =>
                    setCommChannel(e.target.value as (typeof SHOP_COMMUNICATION_CHANNELS)[number])
                  }
                  className="min-h-10 rounded-lg border border-input bg-surface px-2.5 text-xs text-foreground sm:w-52"
                >
                  {SHOP_COMMUNICATION_CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {COMMUNICATION_CHANNEL_LABELS[ch]}
                    </option>
                  ))}
                </select>
                <Input
                  aria-label="Communication log note"
                  value={commNote}
                  onChange={(e) => setCommNote(e.target.value)}
                  maxLength={300}
                  placeholder="Optional summary (never shown to customer)..."
                  className="min-h-10 flex-1 text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={loadingAction === "comm-log"}
                  onClick={() =>
                    void runAction(
                      {
                        action: "LOG_COMMUNICATION",
                        communicationChannel: commChannel,
                        reason: commNote.trim() || undefined,
                      },
                      "comm-log",
                      `${COMMUNICATION_CHANNEL_LABELS[commChannel]} recorded in shop activity log.`,
                    )
                  }
                  className="min-h-10 shrink-0"
                >
                  Log Activity
                </Button>
              </div>
            </div>

            {/* Customer WhatsApp Activity & Self-Report Display */}
            <div className="space-y-1.5 rounded-xl border border-border bg-surface-elevated p-3">
              <p className="font-semibold text-foreground">Customer WhatsApp Initiation</p>
              <p className="text-muted-foreground">
                Link opened by customer:{" "}
                <strong className="text-foreground">{detail.whatsappOpenCount}</strong> time(s)
                {detail.whatsappOpenedAt
                  ? ` (last: ${new Date(detail.whatsappOpenedAt).toLocaleString()})`
                  : ""}
              </p>
              <p className="text-muted-foreground">
                Customer self-reported send:{" "}
                <strong className="text-foreground">
                  {detail.customerConfirmedSentAt
                    ? `Yes (${new Date(detail.customerConfirmedSentAt).toLocaleString()})`
                    : "Not reported yet"}
                </strong>
              </p>
            </div>

            {/* Structured Follow-Up Scheduler */}
            <div className="space-y-2.5 rounded-xl border border-border bg-surface-elevated p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="shop-followup-input"
                  className="flex items-center gap-1.5 font-semibold"
                >
                  <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Schedule Structured Follow-Up</span>
                </label>
                <Link
                  href="/shop/follow-ups"
                  className="text-[11px] font-medium text-primary hover:underline"
                >
                  Open Follow-Up Dashboard
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  aria-label="Follow-up type"
                  value={followUpType}
                  onChange={(e) => setFollowUpType(e.target.value as FollowUpType)}
                  className="min-h-10 rounded-lg border border-input bg-surface px-2.5 text-xs text-foreground"
                >
                  {FOLLOW_UP_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {FOLLOW_UP_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Follow-up priority"
                  value={followUpPriority}
                  onChange={(e) => setFollowUpPriority(e.target.value as FollowUpPriority)}
                  className="min-h-10 rounded-lg border border-input bg-surface px-2.5 text-xs text-foreground"
                >
                  {FOLLOW_UP_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      Priority: {p}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                aria-label="Follow-up note"
                value={followUpNote}
                onChange={(e) => setFollowUpNote(e.target.value)}
                maxLength={500}
                placeholder="Optional follow-up reminder note..."
                className="min-h-10 text-xs"
              />
              <div className="flex gap-2">
                <Input
                  id="shop-followup-input"
                  type="datetime-local"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="min-h-10 flex-1 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  loading={loadingAction === "followup"}
                  disabled={!followUpDate}
                  onClick={() => void handleScheduleTypedFollowUp()}
                  className="min-h-10"
                >
                  Schedule Follow-Up
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* C. Complete PC Hardware Configuration */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Submitted PC Configuration ({detail.items.length} line items)</span>
            </CardTitle>
            <CardDescription>
              Frozen hardware snapshot preserved alongside live shop availability revalidation.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={loadingAction === "revalidate"}
            onClick={() =>
              void runAction(
                { action: "REVALIDATE_AVAILABILITY" },
                "revalidate",
                "Live shop stock revalidated against the preserved customer snapshot.",
              )
            }
            className="min-h-10 self-start sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Revalidate Stock</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {detail.missingSpecGaps.length > 0 || detail.needsReviewCount > 0 ? (
            <Alert variant="warning">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>
                Items Requiring Shop Review ({detail.needsReviewCount} rule check(s))
              </AlertTitle>
              <AlertDescription className="text-xs">
                {detail.missingSpecGaps.length > 0
                  ? `Missing catalogue metadata: ${detail.missingSpecGaps.join("; ")}`
                  : "Check BIOS compatibility, clearances, and peripheral advisories before quoting."}
              </AlertDescription>
            </Alert>
          ) : null}

          {detail.items.map((item) => {
            const sections = buildComponentSpecSections(itemToPublicSpecDto(item));
            return (
              <div
                key={item.id}
                className="rounded-xl border border-border bg-surface-elevated p-3.5 text-xs"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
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
                    <Badge variant="success">
                      Submitted: {item.availabilityAtSubmit.replace(/_/g, " ")}
                    </Badge>
                    {item.liveShopAvailability ? (
                      <Badge
                        variant={
                          item.liveShopAvailability.selectable
                            ? "info"
                            : item.liveShopAvailability.status === "LIMITED"
                              ? "warning"
                              : "error"
                        }
                      >
                        Live: {item.liveShopAvailability.status.replace(/_/g, " ")}
                      </Badge>
                    ) : null}
                  </div>
                </div>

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
                            {r.label}: <span className="font-mono text-foreground">{r.value}</span>
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>
                </details>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Private Shop Internal Notes + Timeline */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Private Shop Internal Notes</span>
            </CardTitle>
            <CardDescription>
              Strictly isolated to authorized {detail.shopName} team members—customers cannot view
              these notes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {detail.permissions.canAddNotes ? (
              <div className="space-y-2.5">
                <textarea
                  rows={3}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  maxLength={2000}
                  placeholder="Record supplier lead time, offline quote reference, or assembly discussion..."
                  className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm text-foreground"
                />
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={quoteRef}
                    onChange={(e) => setQuoteRef(e.target.value)}
                    maxLength={80}
                    placeholder="Optional internal quote ref..."
                    className="flex-1 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    loading={loadingAction === "note"}
                    disabled={noteText.trim().length < 2}
                    onClick={() =>
                      void runAction(
                        {
                          action: "ADD_NOTE",
                          noteText: noteText.trim(),
                          internalQuoteRef: quoteRef.trim() || null,
                        },
                        "note",
                        "Private shop note saved.",
                      )
                    }
                    className="min-h-10 shrink-0"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add Internal Note</span>
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              {detail.internalNotes.length === 0 ? (
                <p className="text-muted-foreground">No internal notes recorded yet.</p>
              ) : (
                detail.internalNotes.map((n) => {
                  const isEditing = editingNoteId === n.id;
                  const isConfirmingDelete = deletingNoteId === n.id;
                  return (
                    <div
                      key={n.id}
                      className="space-y-2 rounded-lg border border-border bg-surface-elevated p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="neutral">{n.authorRole}</Badge>
                          {n.authorName ? (
                            <span className="font-medium text-foreground">{n.authorName}</span>
                          ) : null}
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          {new Date(n.createdAt).toLocaleString()}
                          {n.updatedAt && n.updatedAt !== n.createdAt ? " (edited)" : ""}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            rows={2}
                            aria-label="Edit internal note"
                            value={editNoteText}
                            onChange={(e) => setEditNoteText(e.target.value)}
                            maxLength={2000}
                            className="w-full rounded-lg border border-input bg-surface px-2.5 py-1.5 text-xs text-foreground"
                          />
                          <Input
                            aria-label="Edit internal quote ref"
                            value={editNoteQuoteRef}
                            onChange={(e) => setEditNoteQuoteRef(e.target.value)}
                            maxLength={80}
                            placeholder="Optional quote ref..."
                            className="h-8 text-xs"
                          />
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              loading={loadingAction === `edit-${n.id}`}
                              disabled={editNoteText.trim().length < 2}
                              onClick={() =>
                                void runAction(
                                  {
                                    action: "EDIT_NOTE",
                                    noteId: n.id,
                                    noteText: editNoteText.trim(),
                                    internalQuoteRef: editNoteQuoteRef.trim() || null,
                                  },
                                  `edit-${n.id}`,
                                  "Internal note updated.",
                                )
                              }
                              className="min-h-11"
                            >
                              Save Changes
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingNoteId(null)}
                              className="min-h-11"
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="text-foreground">{n.noteText}</p>
                          {n.internalQuoteRef ? (
                            <p className="font-mono text-[11px] text-primary">
                              Quote Ref: {n.internalQuoteRef}
                            </p>
                          ) : null}
                        </>
                      )}

                      {!isEditing && (n.canEdit || n.canDelete) ? (
                        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2">
                          {n.canEdit ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingNoteId(n.id);
                                setEditNoteText(n.noteText);
                                setEditNoteQuoteRef(n.internalQuoteRef ?? "");
                                setDeletingNoteId(null);
                              }}
                              className="min-h-10 px-2.5 text-xs"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              <span>Edit</span>
                            </Button>
                          ) : null}
                          {n.canDelete && !isConfirmingDelete ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeletingNoteId(n.id)}
                              className="min-h-10 px-2.5 text-xs text-error hover:text-error"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              <span>Delete</span>
                            </Button>
                          ) : null}
                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                loading={loadingAction === `del-${n.id}`}
                                onClick={() =>
                                  void runAction(
                                    { action: "DELETE_NOTE", noteId: n.id },
                                    `del-${n.id}`,
                                    "Internal note deleted.",
                                  )
                                }
                                className="min-h-10 px-3 text-xs"
                              >
                                Confirm Delete
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setDeletingNoteId(null)}
                                className="min-h-10 px-3 text-xs"
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Enquiry Timeline &amp; Status History</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="space-y-2">
              <p className="font-semibold text-foreground">Status Transitions</p>
              {detail.statusHistory.map((h) => (
                <div
                  key={h.id}
                  className="flex flex-col gap-1.5 rounded-lg border border-border bg-surface-elevated p-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {h.fromStatus ? (
                        <>
                          <StatusBadge status={h.fromStatus} />
                          <ArrowRight
                            className="h-3.5 w-3.5 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </>
                      ) : null}
                      <StatusBadge status={h.toStatus} />
                      {h.changedByName ? (
                        <span className="font-medium text-foreground">by {h.changedByName}</span>
                      ) : null}
                    </div>
                    <p className="text-muted-foreground">{h.changeReason ?? "Status update"}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {new Date(h.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <p className="font-semibold text-foreground">Detailed Activity Log</p>
              {detail.activities.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col gap-1 rounded-lg border border-border/70 bg-surface px-2.5 py-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral" className="font-mono text-[10px]">
                        {a.activityType}
                      </Badge>
                      <Badge
                        variant={a.visibilityLevel === "CUSTOMER_VISIBLE" ? "info" : "neutral"}
                        className="text-[10px]"
                      >
                        {a.visibilityLevel === "CUSTOMER_VISIBLE" ? "Customer-visible" : "Internal"}
                      </Badge>
                      {a.actorName || a.actorRole ? (
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {a.actorName ?? a.actorRole}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-foreground">{a.description}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {new Date(a.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Modal Workflows for Quotation Shared, Cancellation & Reopening */}
      <Dialog
        open={modalMode !== null}
        onOpenChange={(open) => {
          if (!open) setModalMode(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {modalMode === "QUOTATION"
                ? "Record Quotation Shared"
                : modalMode === "CANCEL"
                  ? "Cancel Enquiry"
                  : "Reopen Cancelled Enquiry"}
            </DialogTitle>
            <DialogDescription>
              {modalMode === "QUOTATION"
                ? "Record that an external quote was shared directly with the customer. No quotation prices or totals are stored in BuildMyRig."
                : modalMode === "CANCEL"
                  ? "Cancelled enquiries remain permanently preserved in history and require a documented reason."
                  : "Reopening restores this cancelled enquiry to Under Discussion and logs an audit entry with your reason."}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-3 space-y-3 text-xs">
            {modalMode === "QUOTATION" ? (
              <div className="space-y-1.5">
                <label htmlFor="modal-quote-ref" className="font-medium text-foreground">
                  Optional External Quotation Reference
                </label>
                <Input
                  id="modal-quote-ref"
                  value={modalQuotationRef}
                  onChange={(e) => setModalQuotationRef(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. QTN-2026-0412 (reference code only, no amounts)"
                  className="min-h-10 text-xs"
                />
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="modal-status-reason" className="font-medium text-foreground">
                {modalMode === "QUOTATION"
                  ? "Optional Note"
                  : "Required Reason (minimum 5 characters)"}
              </label>
              <textarea
                id="modal-status-reason"
                rows={3}
                value={modalReason}
                onChange={(e) => setModalReason(e.target.value)}
                maxLength={500}
                placeholder={
                  modalMode === "CANCEL"
                    ? "Explain why this enquiry was cancelled..."
                    : modalMode === "REOPEN"
                      ? "Explain why this enquiry is being reopened..."
                      : "Optional note on quotation channel or validity..."
                }
                className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm text-foreground"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalMode(null)}
                className="min-h-10"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={modalMode === "CANCEL" ? "destructive" : "primary"}
                loading={loadingAction === "status"}
                disabled={
                  (modalMode === "CANCEL" || modalMode === "REOPEN") &&
                  modalReason.trim().length < 5
                }
                onClick={() => {
                  const target: EnquiryStatus =
                    modalMode === "QUOTATION"
                      ? "QUOTATION_SHARED"
                      : modalMode === "CANCEL"
                        ? "CANCELLED"
                        : "UNDER_DISCUSSION";
                  void runAction(
                    {
                      action: "UPDATE_STATUS",
                      toStatus: target,
                      expectedVersion: detail.version,
                      reason: modalReason.trim() || undefined,
                      quotationRef:
                        modalMode === "QUOTATION" ? modalQuotationRef.trim() || null : undefined,
                    },
                    "status",
                    modalMode === "REOPEN"
                      ? "Enquiry reopened to Under Discussion."
                      : `Enquiry status updated to ${ENQUIRY_STATUS_LABELS[target]}.`,
                  );
                }}
                className="min-h-10"
              >
                {modalMode === "QUOTATION"
                  ? "Confirm Quotation Shared"
                  : modalMode === "CANCEL"
                    ? "Confirm Cancellation"
                    : "Confirm Reopen"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
