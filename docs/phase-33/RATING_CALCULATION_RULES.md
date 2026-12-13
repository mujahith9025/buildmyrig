# BuildMyRig – Rating Calculation Rules

## Strictly Published-Only Aggregation

Implemented in `computePublicRatingSummary` and `getPublicShopRatingStatsMap` (`src/services/review.service.ts`):

1. **Inclusion Rule:** Only rows where `status === "PUBLISHED"` contribute to public averages, review counts, star histograms, and sub-category averages. `PENDING_MODERATION`, `FLAGGED`, `REJECTED`, and `HIDDEN` rows are strictly excluded.
2. **Zero-Review Truthfulness:** When `publishedReviewCount === 0`, `averageRating` is `null` rather than displaying an invented `0.0` or placeholder `5.0` rating.
3. **Rounding Precision:** `roundOneDecimal(sum / count)` computes ratings to one decimal place (e.g., `4.5`).
4. **Distribution Histogram:** Tracks discrete `5`, `4`, `3`, `2`, and `1` star counts strictly across published reviews.
5. **Category Averages:** Computes independent averages for non-null optional `communication_rating`, `availability_rating`, `service_rating`, and `enquiry_handling_rating` fields.
6. **Shop & Platform Reputation Analytics:**
   - **Shop Response Rate (%):** `(published reviews with a shop response / total published reviews) * 100`.
   - **Average Response Hours:** Mean elapsed hours between `shop_reviews.created_at` and `shop_review_responses.created_at`.
   - **Platform Top Shops & Low-Rated Alerts:** Super Admin analytics rank published shop averages (`< 3.0` highlighted in low-rated alerts).
