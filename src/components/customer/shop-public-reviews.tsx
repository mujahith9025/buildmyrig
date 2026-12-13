"use client";

import { useState } from "react";
import { CheckCircle2, MessageSquare, ShieldCheck, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PublicShopReviewsResultDto } from "@/services/review.service";

interface ShopPublicReviewsProps {
  shopSlug: string;
  shopName: string;
  initialData: PublicShopReviewsResultDto;
}

function StarDisplay({ rating }: { rating: number }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={
            star <= Math.round(rating)
              ? "h-4 w-4 fill-amber-400 text-amber-500"
              : "h-4 w-4 text-muted-foreground/30"
          }
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function ShopPublicReviews({ shopSlug, shopName, initialData }: ShopPublicReviewsProps) {
  const [data, setData] = useState<PublicShopReviewsResultDto>(initialData);
  const [ratingFilter, setRatingFilter] = useState<number | "ALL">("ALL");
  const [sort, setSort] = useState<"newest" | "oldest" | "rating_desc" | "rating_asc">("newest");
  const [loading, setLoading] = useState(false);

  async function loadPage(
    nextPage: number,
    nextRating: number | "ALL" = ratingFilter,
    nextSort: typeof sort = sort,
  ) {
    setLoading(true);
    try {
      const sp = new URLSearchParams({
        page: String(nextPage),
        pageSize: "6",
        sort: nextSort,
      });
      if (nextRating !== "ALL") {
        sp.set("rating", String(nextRating));
      }
      const res = await fetch(
        `/api/v1/shops/${encodeURIComponent(shopSlug)}/reviews?${sp.toString()}`,
      );
      const json = (await res.json()) as {
        ok: boolean;
        data?: PublicShopReviewsResultDto;
      };
      if (res.ok && json.ok && json.data) {
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }

  const { summary, reviews, pagination } = data;

  return (
    <Card id="reviews">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <CardTitle>Verified Customer Reviews</CardTitle>
            </div>
            <CardDescription>
              Published feedback from customers who completed a verified enquiry with {shopName}.
            </CardDescription>
          </div>
          {summary.publishedReviewCount > 0 && summary.averageRating !== null ? (
            <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-elevated px-3 py-2">
              <span className="font-display text-2xl font-bold tabular-nums text-foreground">
                {summary.averageRating.toFixed(1)}
              </span>
              <div className="text-xs">
                <StarDisplay rating={summary.averageRating} />
                <p className="text-muted-foreground tabular-nums">
                  {summary.publishedReviewCount}{" "}
                  {summary.publishedReviewCount === 1 ? "review" : "reviews"}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {summary.publishedReviewCount > 0 ? (
          <>
            {/* 5-star to 1-star distribution breakdown */}
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-surface-elevated p-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const count = summary.distribution[star];
                  const pct =
                    summary.publishedReviewCount > 0
                      ? Math.round((count / summary.publishedReviewCount) * 100)
                      : 0;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => {
                        const next = ratingFilter === star ? "ALL" : star;
                        setRatingFilter(next);
                        void loadPage(1, next, sort);
                      }}
                      aria-pressed={ratingFilter === star}
                      className="flex min-h-10 w-full items-center gap-2 rounded px-1.5 text-left text-xs transition-colors hover:bg-muted/60"
                    >
                      <span className="w-10 shrink-0 font-medium tabular-nums">{star} ★</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-amber-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-8 shrink-0 text-right text-muted-foreground tabular-nums">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { label: "Communication", val: summary.categoryAverages.communication },
                  { label: "Part Availability", val: summary.categoryAverages.availability },
                  { label: "Service Quality", val: summary.categoryAverages.service },
                  { label: "Enquiry Handling", val: summary.categoryAverages.enquiryHandling },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="flex flex-col justify-between rounded-lg border border-border bg-card p-2.5"
                  >
                    <span className="text-muted-foreground">{metric.label}</span>
                    <span className="mt-1 font-display text-sm font-bold tabular-nums text-foreground">
                      {metric.val !== null ? `${metric.val.toFixed(1)} / 5` : "—"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Filter & sort bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={ratingFilter === "ALL" ? "primary" : "outline"}
                  onClick={() => {
                    setRatingFilter("ALL");
                    void loadPage(1, "ALL", sort);
                  }}
                >
                  All Stars
                </Button>
                {[5, 4, 3, 2, 1].map((star) => (
                  <Button
                    key={star}
                    type="button"
                    size="sm"
                    variant={ratingFilter === star ? "primary" : "outline"}
                    onClick={() => {
                      setRatingFilter(star);
                      void loadPage(1, star, sort);
                    }}
                  >
                    {star} ★
                  </Button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="public-reviews-sort" className="text-xs text-muted-foreground">
                  Sort:
                </label>
                <select
                  id="public-reviews-sort"
                  value={sort}
                  onChange={(e) => {
                    const next = e.target.value as typeof sort;
                    setSort(next);
                    void loadPage(1, ratingFilter, next);
                  }}
                  className="min-h-10 rounded-lg border border-border bg-card px-3 text-xs text-foreground"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="rating_desc">Highest Rated</option>
                  <option value="rating_asc">Lowest Rated</option>
                </select>
              </div>
            </div>

            {/* Reviews list */}
            {reviews.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                No published reviews match the selected star filter.
              </p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="space-y-3 rounded-xl border border-border bg-surface-elevated p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            {rev.reviewerDisplayName}
                          </span>
                          {rev.verifiedInteraction ? (
                            <Badge variant="success">
                              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                              <span>Verified Enquiry</span>
                            </Badge>
                          ) : null}
                          {rev.isEdited ? <Badge variant="neutral">Edited</Badge> : null}
                        </div>
                        <StarDisplay rating={rev.overallRating} />
                      </div>
                      <time dateTime={rev.createdAt} className="text-xs text-muted-foreground">
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </time>
                    </div>

                    {rev.title ? (
                      <h4 className="text-sm font-semibold text-foreground">{rev.title}</h4>
                    ) : null}
                    <p className="text-sm leading-relaxed text-foreground/90 break-words">
                      {rev.reviewText}
                    </p>

                    {rev.shopResponse ? (
                      <div className="rounded-lg border border-border bg-card p-3">
                        <div className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-primary">
                          <span className="inline-flex items-center gap-1.5">
                            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                            Response from {shopName}
                          </span>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </div>
                        <p className="text-xs leading-relaxed text-foreground/90 break-words">
                          {rev.shopResponse.responseText}
                        </p>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}

            {pagination.totalPages > 1 ? (
              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={loading || pagination.page <= 1}
                  onClick={() => void loadPage(pagination.page - 1)}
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
                  onClick={() => void loadPage(pagination.page + 1)}
                >
                  Next
                </Button>
              </div>
            ) : null}
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No published customer reviews yet. Reviews appear here after verified enquiries are
            completed and approved through moderation.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
