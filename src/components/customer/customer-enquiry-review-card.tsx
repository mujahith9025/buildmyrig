"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Edit3, ShieldCheck, Star } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CustomerEnquiryReviewEligibilityDto } from "@/services/review.service";

interface CustomerEnquiryReviewCardProps {
  enquiryId: string;
  initialEligibility: CustomerEnquiryReviewEligibilityDto;
}

const STATUS_BADGES: Record<
  string,
  { label: string; variant: "success" | "warning" | "error" | "neutral" }
> = {
  PENDING_MODERATION: { label: "Pending Moderation", variant: "warning" },
  PUBLISHED: { label: "Published", variant: "success" },
  REJECTED: { label: "Not Published", variant: "error" },
  HIDDEN: { label: "Hidden", variant: "neutral" },
  FLAGGED: { label: "Under Review", variant: "warning" },
};

function StarPicker({
  label,
  value,
  onChange,
  optional = false,
}: {
  label: string;
  value: number | null;
  onChange: (val: number | null) => void;
  optional?: boolean;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs font-medium text-foreground">
        <span>
          {label} {optional ? <span className="text-muted-foreground">(optional)</span> : "*"}
        </span>
        {optional && value !== null ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-xs text-muted-foreground underline hover:text-foreground"
          >
            Clear
          </button>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((star) => {
          const active = value !== null && star <= value;
          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              aria-label={`${label}: ${star} of 5 stars`}
              aria-pressed={value === star}
              className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border transition-colors ${
                active
                  ? "border-amber-400 bg-amber-50 text-amber-500 dark:bg-amber-950/40"
                  : "border-border bg-surface-elevated text-muted-foreground hover:border-primary"
              }`}
            >
              <Star className={`h-5 w-5 ${active ? "fill-amber-400" : ""}`} aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CustomerEnquiryReviewCard({
  enquiryId,
  initialEligibility,
}: CustomerEnquiryReviewCardProps) {
  const [state, setState] = useState<CustomerEnquiryReviewEligibilityDto>(initialEligibility);
  const existing = state.existingReview;

  const [editing, setEditing] = useState(false);
  const [overallRating, setOverallRating] = useState<number>(existing?.overallRating ?? 5);
  const [communicationRating, setCommunicationRating] = useState<number | null>(
    existing?.communicationRating ?? null,
  );
  const [availabilityRating, setAvailabilityRating] = useState<number | null>(
    existing?.availabilityRating ?? null,
  );
  const [serviceRating, setServiceRating] = useState<number | null>(
    existing?.serviceRating ?? null,
  );
  const [enquiryHandlingRating, setEnquiryHandlingRating] = useState<number | null>(
    existing?.enquiryHandlingRating ?? null,
  );
  const [title, setTitle] = useState(existing?.title ?? "");
  const [reviewText, setReviewText] = useState(existing?.reviewText ?? "");
  const [reconsiderNote, setReconsiderNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null,
  );

  async function handleSubmitNew(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enquiryId,
          shopId: state.shop.id,
          overallRating,
          communicationRating,
          availabilityRating,
          serviceRating,
          enquiryHandlingRating,
          title: title.trim() || null,
          reviewText: reviewText.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: NonNullable<CustomerEnquiryReviewEligibilityDto["existingReview"]>;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setFeedback({ type: "error", message: json.error?.message ?? "Unable to submit review." });
        return;
      }
      setState({
        ...state,
        eligible: false,
        reason: "A review has already been submitted for this enquiry.",
        existingReview: json.data,
      });
      setFeedback({
        type: "success",
        message: "Review submitted! It is now queued for Super Admin moderation.",
      });
    } catch {
      setFeedback({ type: "error", message: "Network error while submitting review." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!existing) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/reviews/${existing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          overallRating,
          communicationRating,
          availabilityRating,
          serviceRating,
          enquiryHandlingRating,
          title: title.trim() || null,
          reviewText: reviewText.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: NonNullable<CustomerEnquiryReviewEligibilityDto["existingReview"]>;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setFeedback({ type: "error", message: json.error?.message ?? "Unable to update review." });
        return;
      }
      setState({ ...state, existingReview: json.data });
      setEditing(false);
      setFeedback({
        type: "success",
        message: "Updated review saved and queued for moderation verification.",
      });
    } catch {
      setFeedback({ type: "error", message: "Network error while updating review." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestReconsideration(e: React.FormEvent) {
    e.preventDefault();
    if (!existing) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/reviews/${existing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RECONSIDERATION",
          details: reconsiderNote.trim(),
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          message: json.error?.message ?? "Unable to submit reconsideration request.",
        });
        return;
      }
      setReconsiderNote("");
      setFeedback({
        type: "success",
        message: "Reconsideration request sent to platform moderation.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card id="review">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span>Shop Experience &amp; Review</span>
            </CardTitle>
            <CardDescription>
              Verified feedback for {state.shop.name} based on this enquiry.
            </CardDescription>
          </div>
          {existing ? (
            <Badge variant={STATUS_BADGES[existing.status]?.variant ?? "neutral"}>
              {STATUS_BADGES[existing.status]?.label ?? existing.status}
            </Badge>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {feedback ? (
          <Alert variant={feedback.type === "success" ? "success" : "error"}>
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            )}
            <AlertTitle>{feedback.type === "success" ? "Saved" : "Action blocked"}</AlertTitle>
            <AlertDescription>{feedback.message}</AlertDescription>
          </Alert>
        ) : null}

        {!existing && !state.eligible ? (
          <div className="rounded-xl border border-dashed border-border bg-surface-elevated p-4 text-xs text-muted-foreground">
            {state.reason}
          </div>
        ) : null}

        {!existing && state.eligible ? (
          <form onSubmit={(e) => void handleSubmitNew(e)} className="space-y-4">
            <StarPicker
              label="Overall Experience Rating"
              value={overallRating}
              onChange={(v) => setOverallRating(v ?? 5)}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <StarPicker
                label="Communication"
                value={communicationRating}
                onChange={setCommunicationRating}
                optional
              />
              <StarPicker
                label="Component Availability"
                value={availabilityRating}
                onChange={setAvailabilityRating}
                optional
              />
              <StarPicker
                label="Service Experience"
                value={serviceRating}
                onChange={setServiceRating}
                optional
              />
              <StarPicker
                label="Enquiry Handling"
                value={enquiryHandlingRating}
                onChange={setEnquiryHandlingRating}
                optional
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="review-title" className="text-xs font-medium text-foreground">
                Review Headline <span className="text-muted-foreground">(optional)</span>
              </label>
              <input
                id="review-title"
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Summarize your build experience"
                className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="review-body" className="text-xs font-medium text-foreground">
                Your Honest Review * (10–2000 characters)
              </label>
              <textarea
                id="review-body"
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Share helpful details about communication, component guidance, and handover quality..."
                className="w-full rounded-lg border border-border bg-card p-3 text-sm text-foreground"
              />
            </div>

            <Button type="submit" loading={submitting} className="min-h-11 w-full sm:w-auto">
              Submit Verified Review
            </Button>
          </form>
        ) : null}

        {existing && !editing ? (
          <div className="space-y-3 rounded-xl border border-border bg-surface-elevated p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-bold tabular-nums">
                  {existing.overallRating} / 5 ★
                </span>
                {existing.verifiedInteraction ? (
                  <Badge variant="success">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    <span>Verified Enquiry</span>
                  </Badge>
                ) : null}
              </div>
              {existing.canEdit ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setEditing(true)}
                  className="min-h-10"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit Review</span>
                </Button>
              ) : null}
            </div>

            {existing.title ? (
              <p className="text-sm font-semibold text-foreground">{existing.title}</p>
            ) : null}
            <p className="text-sm leading-relaxed text-foreground/90 break-words">
              {existing.reviewText}
            </p>

            {existing.shopResponse ? (
              <div className="rounded-lg border border-border bg-card p-3 text-xs">
                <p className="mb-1 font-semibold text-primary">Shop Response</p>
                <p className="text-foreground/90 break-words">
                  {existing.shopResponse.responseText}
                </p>
              </div>
            ) : null}

            {existing.canRequestReconsideration ? (
              <form
                onSubmit={(e) => void handleRequestReconsideration(e)}
                className="space-y-2 border-t border-border pt-3"
              >
                <label
                  htmlFor="review-reconsider"
                  className="block text-xs font-medium text-foreground"
                >
                  Request Moderation Reconsideration
                </label>
                <textarea
                  id="review-reconsider"
                  required
                  minLength={5}
                  maxLength={600}
                  rows={2}
                  value={reconsiderNote}
                  onChange={(e) => setReconsiderNote(e.target.value)}
                  placeholder="Explain why this review complies with community guidelines..."
                  className="w-full rounded-lg border border-border bg-card p-2.5 text-xs text-foreground"
                />
                <Button type="submit" size="sm" variant="outline" loading={submitting}>
                  Submit Reconsideration Request
                </Button>
              </form>
            ) : null}
          </div>
        ) : null}

        {existing && editing ? (
          <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4">
            <StarPicker
              label="Updated Rating"
              value={overallRating}
              onChange={(v) => setOverallRating(v ?? 5)}
            />
            <div className="space-y-1.5">
              <label htmlFor="edit-review-title" className="text-xs font-medium text-foreground">
                Headline
              </label>
              <input
                id="edit-review-title"
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-review-body" className="text-xs font-medium text-foreground">
                Updated Review Text *
              </label>
              <textarea
                id="edit-review-body"
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                className="w-full rounded-lg border border-border bg-card p-3 text-sm text-foreground"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={submitting} className="min-h-11">
                Save Changes
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(false)}
                className="min-h-11"
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
