"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  RotateCcw,
  ShieldAlert,
  Star,
  XCircle,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { REVIEW_MODERATION_STATUSES } from "@/lib/validation/reviews";
import type { AdminModerationReviewDto, AdminReviewAnalyticsDto } from "@/services/review.service";
import type { ReviewModerationStatus } from "@/types/database.types";

interface AdminReviewsClientProps {
  initialReviews: AdminModerationReviewDto[];
  initialAnalytics: AdminReviewAnalyticsDto;
  initialPagination: { page: number; pageSize: number; totalCount: number; totalPages: number };
}

const STATUS_BADGE: Record<ReviewModerationStatus, "success" | "warning" | "error" | "neutral"> = {
  PUBLISHED: "success",
  PENDING_MODERATION: "warning",
  FLAGGED: "error",
  REJECTED: "error",
  HIDDEN: "neutral",
};

export function AdminReviewsClient({
  initialReviews,
  initialAnalytics,
  initialPagination,
}: AdminReviewsClientProps) {
  const [reviews, setReviews] = useState(initialReviews);
  const [analytics, setAnalytics] = useState(initialAnalytics);
  const [pagination, setPagination] = useState(initialPagination);
  const [statusFilter, setStatusFilter] = useState<"ALL" | ReviewModerationStatus>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);

  async function refreshQueue(
    page = pagination.page,
    nextStatus: "ALL" | ReviewModerationStatus = statusFilter,
    nextQuery = searchQuery,
  ) {
    const sp = new URLSearchParams({
      status: nextStatus,
      page: String(page),
      pageSize: "15",
    });
    if (nextQuery.trim()) sp.set("q", nextQuery.trim());
    const res = await fetch(`/api/v1/admin/reviews?${sp.toString()}`);
    const json = (await res.json()) as {
      ok: boolean;
      data?: {
        reviews: AdminModerationReviewDto[];
        analytics: AdminReviewAnalyticsDto;
        pagination: typeof initialPagination;
      };
    };
    if (res.ok && json.ok && json.data) {
      setReviews(json.data.reviews);
      setAnalytics(json.data.analytics);
      setPagination(json.data.pagination);
    }
  }

  async function handleModerate(
    reviewId: string,
    action: "PUBLISH" | "REJECT" | "HIDE" | "RESTORE",
  ) {
    setBusyId(reviewId);
    setBanner(null);
    try {
      const res = await fetch(`/api/v1/admin/reviews/${reviewId}/moderate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          reason: (reasonMap[reviewId] ?? "").trim() || null,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setBanner({ type: "error", message: json.error?.message ?? "Moderation failed." });
        return;
      }
      setBanner({ type: "success", message: `Review moderation action (${action}) recorded.` });
      await refreshQueue();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Review Moderation &amp; Platform Reputation
        </h1>
        <p className="text-sm text-muted-foreground">
          Moderate pending, flagged, or disputed reviews, inspect abuse signals, and monitor
          platform-wide shop rating health.
        </p>
      </div>

      {banner ? (
        <Alert variant={banner.type === "success" ? "success" : "error"}>
          {banner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
          )}
          <AlertTitle>{banner.type === "success" ? "Moderated" : "Moderation blocked"}</AlertTitle>
          <AlertDescription>{banner.message}</AlertDescription>
        </Alert>
      ) : null}

      {/* Platform analytics KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Reviews</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{analytics.counts.totalReviews}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {analytics.counts.publishedCount} published
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending Queue</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{analytics.counts.pendingCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Awaiting review</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Flagged / Reports</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {analytics.counts.flaggedCount} / {analytics.counts.openReportsCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {analytics.suspiciousBurstCount} burst alerts
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg Published Score</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {analytics.averagePublishedRating !== null
                ? `${analytics.averagePublishedRating.toFixed(1)} ★`
                : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Platform average</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Shop Response Rate</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {analytics.shopResponseRatePercent}%
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Avg{" "}
            {analytics.averageResponseHours !== null ? `${analytics.averageResponseHours}h` : "—"}
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "ALL" ? "primary" : "outline"}
              onClick={() => {
                setStatusFilter("ALL");
                void refreshQueue(1, "ALL", searchQuery);
              }}
            >
              All
            </Button>
            {REVIEW_MODERATION_STATUSES.map((st) => (
              <Button
                key={st}
                type="button"
                size="sm"
                variant={statusFilter === st ? "primary" : "outline"}
                onClick={() => {
                  setStatusFilter(st);
                  void refreshQueue(1, st, searchQuery);
                }}
              >
                {st.replaceAll("_", " ")}
              </Button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void refreshQueue(1, statusFilter, searchQuery);
            }}
            className="flex gap-2"
          >
            <label htmlFor="admin-review-search" className="sr-only">
              Search reviews
            </label>
            <input
              id="admin-review-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search shop or text..."
              className="min-h-10 rounded-lg border border-border bg-card px-3 text-xs text-foreground"
            />
            <Button type="submit" size="sm" variant="outline">
              Search
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Queue items */}
      {reviews.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No reviews match the selected moderation filter.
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
                      <span className="font-semibold text-foreground">{rev.shopName}</span>
                      <span className="text-xs text-muted-foreground">
                        by {rev.customerDisplayName}
                      </span>
                      {rev.enquiryNo ? <Badge variant="neutral">{rev.enquiryNo}</Badge> : null}
                      <Badge variant={STATUS_BADGE[rev.status]}>{rev.status}</Badge>
                    </div>
                    <div className="flex items-center gap-1 text-sm font-semibold text-amber-500">
                      <Star className="h-4 w-4 fill-amber-400" aria-hidden="true" />
                      <span className="tabular-nums">{rev.overallRating} / 5</span>
                    </div>
                  </div>
                  <time dateTime={rev.createdAt} className="text-xs text-muted-foreground">
                    {new Date(rev.createdAt).toLocaleString()}
                  </time>
                </div>
                {rev.title ? <CardTitle className="text-base">{rev.title}</CardTitle> : null}
              </CardHeader>

              <CardContent className="space-y-4">
                <p className="text-sm leading-relaxed text-foreground/90 break-words">
                  {rev.reviewText}
                </p>

                {rev.moderationReason ? (
                  <div className="rounded-lg border border-border bg-surface-elevated p-2.5 text-xs text-muted-foreground">
                    <strong>Internal Moderation Note:</strong> {rev.moderationReason}
                  </div>
                ) : null}

                {rev.reports.length > 0 ? (
                  <div className="space-y-1.5 rounded-lg border border-danger-border bg-danger-bg/40 p-3 text-xs">
                    <p className="flex items-center gap-1.5 font-semibold text-danger">
                      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                      <span>Reports / Escalations ({rev.reports.length})</span>
                    </p>
                    {rev.reports.map((rep) => (
                      <div key={rep.id} className="text-foreground/90">
                        <span className="font-medium">
                          [{rep.reporterRole} · {rep.reasonCategory} · {rep.status}]
                        </span>{" "}
                        {rep.details}
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="space-y-2 border-t border-border pt-3">
                  <label
                    htmlFor={`mod-reason-${rev.id}`}
                    className="block text-xs font-medium text-foreground"
                  >
                    Audit Moderation Reason (required for Reject or Hide)
                  </label>
                  <input
                    id={`mod-reason-${rev.id}`}
                    type="text"
                    maxLength={500}
                    value={reasonMap[rev.id] ?? ""}
                    onChange={(e) =>
                      setReasonMap((prev) => ({ ...prev, [rev.id]: e.target.value }))
                    }
                    placeholder="Document reason for audit log..."
                    className="min-h-10 w-full rounded-lg border border-border bg-card px-3 text-xs text-foreground"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      loading={busyId === rev.id}
                      onClick={() => void handleModerate(rev.id, "PUBLISH")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Publish</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      loading={busyId === rev.id}
                      onClick={() => void handleModerate(rev.id, "REJECT")}
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reject</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      loading={busyId === rev.id}
                      onClick={() => void handleModerate(rev.id, "HIDE")}
                    >
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hide</span>
                    </Button>
                    {rev.status === "HIDDEN" || rev.status === "REJECTED" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        loading={busyId === rev.id}
                        onClick={() => void handleModerate(rev.id, "RESTORE")}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Restore</span>
                      </Button>
                    ) : null}
                  </div>
                </div>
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
            disabled={pagination.page <= 1}
            onClick={() => void refreshQueue(pagination.page - 1)}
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
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => void refreshQueue(pagination.page + 1)}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}
