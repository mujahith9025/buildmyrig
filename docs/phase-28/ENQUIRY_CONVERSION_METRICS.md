# Phase 28 – Enquiry Conversion & Performance Metrics

## Documented Metric Formulas (`calculateShopAnalyticsFromData`)

1. **Eligible Enquiries Denominator (`eligibleDenominator`)**
   - Total non-deleted enquiries belonging to the authorized shop whose `created_at` falls inside the selected date window (and optional status filter).

2. **Enquiry Conversion Rate (`conversionRatePct`)**
   - Formula: `round1(((confirmedCount + completedCount) / eligibleDenominator) * 100)`
   - Returns `null` (rendered as `"Unavailable"`) when `eligibleDenominator === 0`.

3. **Completion Rate (`completionRatePct`)**
   - Formula: `round1((completedCount / (confirmedCount + completedCount)) * 100)`
   - Returns `null` when zero enquiries have reached `CONFIRMED` or `COMPLETED`.

4. **Cancellation Rate (`cancellationRatePct`)**
   - Formula: `round1((cancelledCount / eligibleDenominator) * 100)`
   - Returns `null` when `eligibleDenominator === 0`.

5. **Average First-Response Time (`avgResponseHours`)**
   - Evaluated strictly over enquiries inside the window that possess a genuine recorded shop contact timestamp (`SHOP_COMMUNICATION_LOGGED` or `SHOP_STATUS_UPDATED` transitioning into `CONTACTED`, `UNDER_DISCUSSION`, `QUOTATION_SHARED`, `CONFIRMED`, or `COMPLETED`) at or after `created_at`.
   - Formula: Mean `(firstContactTimestamp - created_at)` in hours, paired with `responseSampleSize`.
   - When `responseSampleSize === 0`, returns `null` (rendered as `"Unavailable"` with explanation `"No recorded shop contact timestamps"`), never inventing response metrics.
