"use client";

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Info,
  Mail,
  MessageCircle,
  Phone,
} from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CustomerEnquiryDetailDto } from "@/services/enquiry.service";
import type {
  EnquiryWhatsAppHandoffDto,
  WhatsAppActionResultDto,
} from "@/services/whatsapp.service";

interface WhatsAppHandoffPanelProps {
  enquiryId: string;
  enquiryNo: string;
  initialHandoff: EnquiryWhatsAppHandoffDto;
  onEnquiryUpdated?: (updated: CustomerEnquiryDetailDto) => void;
}

export function WhatsAppHandoffPanel({
  enquiryId,
  enquiryNo,
  initialHandoff,
  onEnquiryUpdated,
}: WhatsAppHandoffPanelProps) {
  const [handoff, setHandoff] = useState<EnquiryWhatsAppHandoffDto>(initialHandoff);
  const [loadingAction, setLoadingAction] = useState<"open" | "confirm" | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [popupFallbackUrl, setPopupFallbackUrl] = useState<string | null>(null);

  async function handleOpenWhatsApp() {
    setLoadingAction("open");
    setErrorMsg(null);
    setPopupFallbackUrl(null);

    try {
      const res = await fetch(`/api/v1/enquiries/${enquiryId}/whatsapp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "CLICKED_OPEN" }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: WhatsAppActionResultDto;
      };

      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(
          json.error?.message ??
            "Unable to initiate WhatsApp handoff right now. You can still copy your formatted message below.",
        );
        return;
      }

      setHandoff(json.data.handoff);
      onEnquiryUpdated?.(json.data.enquiry);

      const url = json.data.handoff.clickToChatUrl;
      if (url) {
        const opened = window.open(url, "_blank", "noopener,noreferrer");
        // Always retain direct link fallback in case mobile browser / popup blocker intercepts window.open
        setPopupFallbackUrl(url);
        if (!opened) {
          setErrorMsg(
            "Your browser blocked the automatic WhatsApp pop-up. Tap the direct 'Open WhatsApp Link' fallback below or copy the message.",
          );
        }
      }
    } catch {
      setErrorMsg(
        "Network error while logging WhatsApp click. You can still copy your formatted enquiry message below.",
      );
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleReportSent() {
    setLoadingAction("confirm");
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/enquiries/${enquiryId}/whatsapp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "CUSTOMER_REPORTED_SENT" }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: WhatsAppActionResultDto;
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to save your confirmation right now.");
        return;
      }
      setHandoff(json.data.handoff);
      onEnquiryUpdated?.(json.data.enquiry);
    } catch {
      setErrorMsg("Network error while recording customer confirmation.");
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleCopyMessage() {
    try {
      await navigator.clipboard.writeText(handoff.previewMessage);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2500);
    } catch {
      setErrorMsg("Clipboard copy unavailable—please select and copy the message text manually.");
    }
  }

  return (
    <Card id="whatsapp-handoff-panel" className="border-primary/30">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <MessageCircle className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>WhatsApp Shop Handoff</span>
            </CardTitle>
            <CardDescription>
              Open WhatsApp with a formatted build enquiry message addressed to{" "}
              <strong>{handoff.shopPublicContact.shopName}</strong>.
            </CardDescription>
          </div>
          {handoff.available ? (
            <Badge variant="success">Click-to-Chat Ready</Badge>
          ) : (
            <Badge variant="warning">WhatsApp Unavailable</Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <Alert variant="info">
          <Info className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Manual Send Required (Delivery Not Auto-Verified)</AlertTitle>
          <AlertDescription>{handoff.deliveryDisclaimer}</AlertDescription>
        </Alert>

        {errorMsg ? (
          <Alert variant="warning">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Attention</AlertTitle>
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        ) : null}

        {!handoff.available ? (
          <Alert variant="warning">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Direct WhatsApp Link Unavailable</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>{handoff.unavailableMessage}</p>
              {handoff.shopPublicContact.contactPhone || handoff.shopPublicContact.contactEmail ? (
                <div className="flex flex-wrap gap-3 pt-1 text-xs">
                  {handoff.shopPublicContact.contactPhone ? (
                    <span className="flex items-center gap-1 font-medium text-foreground">
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      {handoff.shopPublicContact.contactPhone}
                    </span>
                  ) : null}
                  {handoff.shopPublicContact.contactEmail ? (
                    <span className="flex items-center gap-1 font-medium text-foreground">
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      {handoff.shopPublicContact.contactEmail}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : null}

        {/* Action Strip */}
        <div className="flex flex-col gap-2.5 sm:flex-row">
          {handoff.available ? (
            <Button
              type="button"
              loading={loadingAction === "open"}
              onClick={() => void handleOpenWhatsApp()}
              data-testid="continue-to-whatsapp-button"
              className="min-h-12 flex-1"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Continue to WhatsApp</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : null}

          <Button
            type="button"
            variant="outline"
            onClick={() => void handleCopyMessage()}
            data-testid="copy-whatsapp-message-button"
            className="min-h-12 flex-1 sm:flex-none"
          >
            {copiedMsg ? (
              <Check className="h-4 w-4 text-success" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copiedMsg ? "Message Copied" : "Copy Message & Ref ID"}</span>
          </Button>
        </div>

        {/* Direct Link Pop-up Blocker Fallback */}
        {popupFallbackUrl ? (
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-xs">
            <p className="font-medium text-foreground">
              If WhatsApp did not open automatically on your browser/device:
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" asChild className="min-h-10">
                <a href={popupFallbackUrl} target="_blank" rel="noopener noreferrer">
                  <span>Open WhatsApp Link Directly</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={loadingAction === "confirm"}
                onClick={() => void handleReportSent()}
                data-testid="confirm-whatsapp-sent-button"
                className="min-h-10"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>I Sent the WhatsApp Message</span>
              </Button>
            </div>
          </div>
        ) : handoff.available && handoff.tracking.whatsappOpenCount > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-elevated p-3 text-xs">
            <span className="text-muted-foreground">
              WhatsApp opened {handoff.tracking.whatsappOpenCount} time(s). Already pressed send
              inside WhatsApp?
            </span>
            {handoff.tracking.customerConfirmedSentAt ? (
              <Badge variant="success">
                Customer Reported Sent (
                {new Date(handoff.tracking.customerConfirmedSentAt).toLocaleString()})
              </Badge>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={loadingAction === "confirm"}
                onClick={() => void handleReportSent()}
                data-testid="confirm-whatsapp-sent-button"
                className="min-h-10"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>I Sent the WhatsApp Message</span>
              </Button>
            )}
          </div>
        ) : null}

        {handoff.tracking.customerConfirmedSentAt && !popupFallbackUrl ? null : null}

        {handoff.tracking.customerConfirmedSentAt && popupFallbackUrl ? (
          <p className="text-xs text-muted-foreground">
            Recorded customer self-report on{" "}
            {new Date(handoff.tracking.customerConfirmedSentAt).toLocaleString()} (unverified
            delivery; awaiting shop reply).
          </p>
        ) : null}

        {/* Collapsible Message Preview */}
        <details className="rounded-xl border border-border bg-surface-elevated p-3.5 text-xs">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-medium text-foreground">
            <span>
              Preview Prefilled Message ({handoff.charCount} chars
              {handoff.isCompact ? " · compact format" : ""})
            </span>
            <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </summary>
          <pre
            data-testid="whatsapp-message-preview"
            className="mt-3 overflow-x-auto rounded-lg border border-border bg-surface p-3 font-sans text-xs leading-relaxed whitespace-pre-wrap text-foreground"
          >
            {handoff.previewMessage}
          </pre>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Generated cleanly from persisted enquiry snapshot {enquiryNo} (zero pricing fields).
          </p>
        </details>
      </CardContent>
    </Card>
  );
}
