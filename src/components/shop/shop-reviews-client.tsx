"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Flag, MessageSquare, ShieldCheck, Star } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { REVIEW_REPORT_CATEGORIES } from "@/lib/validation/reviews";
import type { ShopOwnerReviewsResultDto } from "@/services/review.service";

interface ShopReviewsClientProps {
  initialData: ShopOwnerReviewsResultDto;
  canRespond: boolean;
  canFlag: boolean;
}

export function ShopReviewsClient({ initialData, canRespond, canFlag }: ShopReviewsClientProps) {
  const [data, setData] = useState<ShopOwnerReviewsResultDto>(initialData);
  const [ratingFilter, setRatingFilter] = useState<number | "ALL">("ALL");
  const [sort, setSort] = useState<"newest" | "oldest" | "rating_desc" | "rating_asc">("newest");
  const [loading, setLoading] = useState(false);

  const [activeRespondId, setActiveRespondId] = useState<string | null>(null);
  const [responseDraft, setResponseDraft] = useState("");
  const [activeFlagId, setActiveFlagId] = useState<string | null>(null);
  const [flagCategory, setFlagCategory] = useState<string>("SPAM");
  const [flagDetails, setFlagDetails] = useState("");
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);

  async function refreshList(
    page = data.pagination.page,
    nextRating: number | "ALL" = ratingFilter,
    nextSort: typeof sort = sort,
  ) {
    setLoading(true);
    try {
      const sp = new URLSearchParams({
        page: String(page),
        pageSize: "12",
        sort: nextSort,
      });
      if (nextRating !== "ALL") sp.set("rating", String(nextRating));
      const res = await fetch(`/api/v1/shop/reviews?${sp.toString()}`);
      const json = (await res.json()) as { ok: boolean; data?: ShopOwnerReviewsResultDto };
      if (res.ok && json.ok && json.data) {
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveResponse(reviewId: string) {
    setSubmittingId(reviewId);
    setBanner(null);
    try {
      const res = await fetch(`/api/v1/shop/reviews/${reviewId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ responseText: responseDraft.trim() }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setBanner({ type: "error", message: json.error?.message ?? "Unable to save response." });
        return;
      }
      setActiveRespondId(null);
      setResponseDraft("");
      setBanner({ type: "success", message: "Official shop response published." });
      await refreshList();
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleFlagReview(reviewId: string) {
    setSubmittingId(reviewId);
    setBanner(null);
    try {
      const res = await fetch(`/api/v1/shop/reviews/${reviewId}/flag`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reasonCategory: flagCategory,
          details: flagDetails.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setBanner({ type: "error", message: json.error?.message ?? "Unable to report review." });
        return;
      }
      setActiveFlagId(null);
      setFlagDetails("");
      setBanner({
        type: "success",
        message: "Review flagged and sent to Super Admin moderation for evaluation.",
      });
      await refreshList();
    } finally {
      setSubmittingId(null);
    }
  }

  const { summary, analytics, reviews, pagination } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Customer Reviews &amp; Reputation
        </h1>
        <p className="text-sm text-muted-foreground">
          Monitor verified published reviews, publish professional shop replies, and escalate
          suspected policy violations to Super Admin moderation.
        </p>
      </div>

      {banner ? (
        <Alert variant={banner.type === "success" ? "success" : "error"}>
          {banner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
          )}
          <AlertTitle>{banner.type === "success" ? "Updated" : "Action failed"}</AlertTitle>
          <AlertDescription>{banner.message}</AlertDescription>
        </Alert>
      ) : null}

      {/* Metrics grid */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Published Rating</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {summary.averageRating !== null ? `${summary.averageRating.toFixed(1)} / 5` : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Across {summary.publishedReviewCount} published reviews
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Response Rate</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {analytics.responseRatePercent}%
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {analytics.respondedCount} replied · {analytics.pendingResponseCount} awaiting reply
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg Reply Speed</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {analytics.averageResponseHours !== null ? `${analytics.averageResponseHours}h` : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Time to first shop response
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Open Flags</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{analytics.openFlagsCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Reports under Super Admin review
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4">
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={ratingFilter === "ALL" ? "primary" : "outline"}
              onClick={() => {
                setRatingFilter("ALL");
                void refreshList(1, "ALL", sort);
              }}
            >
              All Published
            </Button>
            {[5, 4, 3, 2, 1].map((star) => (
              <Button
                key={star}
                type="button"
                size="sm"
                variant={ratingFilter === star ? "primary" : "outline"}
                onClick={() => {
                  setRatingFilter(star);
                  void refreshList(1, star, sort);
                }}
              >
                {star} ★ ({summary.distribution[star as 1 | 2 | 3 | 4 | 5]})
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="shop-reviews-sort" className="text-xs text-muted-foreground">
              Sort:
            </label>
            <select
              id="shop-reviews-sort"
              value={sort}
              onChange={(e) => {
                const next = e.target.value as typeof sort;
                setSort(next);
                void refreshList(1, ratingFilter, next);
              }}
              className="min-h-10 rounded-lg border border-border bg-card px-3 text-xs text-foreground"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="rating_desc">Highest Rated</option>
              <option value="rating_asc">Lowest Rated</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Review cards */}
      {reviews.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No published reviews found for this filter.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => (
            <Card key={rev.id}>
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {rev.reviewerDisplayName}
                      </span>
                      {rev.enquiryNo ? <Badge variant="neutral">Ref: {rev.enquiryNo}</Badge> : null}
                      {rev.verifiedInteraction ? (
                        <Badge variant="success">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          <span>Verified</span>
                        </Badge>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1 text-sm font-semibold text-amber-500">
                      <Star className="h-4 w-4 fill-amber-400" aria-hidden="true" />
                      <span className="tabular-nums">{rev.overallRating} / 5</span>
                    </div>
                  </div>
                  <time dateTime={rev.createdAt} className="text-xs text-muted-foreground">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </time>
                </div>
                {rev.title ? <CardTitle className="text-base">{rev.title}</CardTitle> : null}
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm leading-relaxed text-foreground/90 break-words">
                  {rev.reviewText}
                </p>

                {rev.shopResponse ? (
                  <div className="rounded-lg border border-border bg-surface-elevated p-3 text-xs">
                    <p className="mb-1 font-semibold text-primary">Your Published Response</p>
                    <p className="text-foreground/90 break-words">
                      {rev.shopResponse.responseText}
                    </p>
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  {canRespond ? (
                    <Button
                      type="button"
                      size="sm"
                      variant={rev.shopResponse ? "outline" : "primary"}
                      onClick={() => {
                        setActiveRespondId(activeRespondId === rev.id ? null : rev.id);
                        setResponseDraft(rev.shopResponse?.responseText ?? "");
                        setActiveFlagId(null);
                      }}
                      className="min-h-10"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{rev.shopResponse ? "Edit Response" : "Respond"}</span>
                    </Button>
                  ) : null}
                  {canFlag ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setActiveFlagId(activeFlagId === rev.id ? null : rev.id);
                        setActiveRespondId(null);
                      }}
                      className="min-h-10"
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Report / Flag</span>
                    </Button>
                  ) : null}
                </div>

                {activeRespondId === rev.id ? (
                  <div className="space-y-2 rounded-lg border border-border bg-surface-elevated p-3">
                    <label
                      htmlFor={`resp-${rev.id}`}
                      className="block text-xs font-medium text-foreground"
                    >
                      Official Public Shop Response (must not contain customer phone/email)
                    </label>
                    <textarea
                      id={`resp-${rev.id}`}
                      rows={3}
                      maxLength={1200}
                      value={responseDraft}
                      onChange={(e) => setResponseDraft(e.target.value)}
                      placeholder="Thank the customer or clarify component support respectfully..."
                      className="w-full rounded-lg border border-border bg-card p-2.5 text-xs text-foreground"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        loading={submittingId === rev.id}
                        disabled={responseDraft.trim().length < 5}
                        onClick={() => void handleSaveResponse(rev.id)}
                      >
                        Save Response
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setActiveRespondId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : null}

                {activeFlagId === rev.id ? (
                  <div className="space-y-2 rounded-lg border border-danger-border bg-danger-bg/40 p-3">
                    <label
                      htmlFor={`flag-cat-${rev.id}`}
                      className="block text-xs font-medium text-foreground"
                    >
                      Report Reason
                    </label>
                    <select
                      id={`flag-cat-${rev.id}`}
                      value={flagCategory}
                      onChange={(e) => setFlagCategory(e.target.value)}
                      className="min-h-10 w-full rounded-lg border border-border bg-card px-2.5 text-xs text-foreground"
                    >
                      {REVIEW_REPORT_CATEGORIES.filter(
                        (c) => c !== "MODERATION_RECONSIDERATION",
                      ).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                    <label
                      htmlFor={`flag-details-${rev.id}`}
                      className="block text-xs font-medium text-foreground"
                    >
                      Details for Super Admin Moderator
                    </label>
                    <textarea
                      id={`flag-details-${rev.id}`}
                      rows={2}
                      maxLength={800}
                      value={flagDetails}
                      onChange={(e) => setFlagDetails(e.target.value)}
                      placeholder="Explain why this review violates moderation rules..."
                      className="w-full rounded-lg border border-border bg-card p-2.5 text-xs text-foreground"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        loading={submittingId === rev.id}
                        disabled={flagDetails.trim().length < 5}
                        onClick={() => void handleFlagReview(rev.id)}
                      >
                        Submit Abuse Report
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setActiveFlagId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 ? (
        <div className="flex items-center justify-between">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading || pagination.page <= 1}
            onClick={() => void refreshList(pagination.page - 1)}
          >
            Previous
          </Button>
          <span className="text-xs text-muted-foreground tabular-nums">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading || pagination.page >= pagination.totalPages}
            onClick={() => void refreshList(pagination.page + 1)}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}
