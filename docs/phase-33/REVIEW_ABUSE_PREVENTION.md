# BuildMyRig – Review Abuse Prevention & Privacy Controls

## Multi-Layered Abuse Safeguards

1. **Verified Interaction Binding:**
   - Only completed enquiries owned by the authenticated customer (`enquiries.status === "COMPLETED"`, `customer_id === context.userId`) can trigger a review submission.
   - Database trigger `guard_shop_review_eligibility` and `UNIQUE (enquiry_id)` enforce 1:1 authenticity at the PostgreSQL layer.

2. **Automated Content Screening (`assessReviewAbuseSignals`):**
   - Strips `<` / `>` HTML brackets and normalizes whitespace (`sanitizeReviewText`).
   - Detects external URLs/domains (`https://`, `http://`, `www.`, common TLD domains) and repetitive character flood patterns (`(.)\1{9,}`).
   - Suspicious matches route cleanly to `FLAGGED` rather than publishing publicly or silently deleting honest negative reviews.

3. **Burst Velocity Detection:**
   - Submitting `>= 3` reviews by the same customer within a 10-minute window flags subsequent submissions as `FLAGGED` for moderator verification and increments `suspiciousBurstCount` on the Super Admin dashboard.
   - Endpoint-level sliding-window rate limits (`enforceRateLimit`) cap submissions (`10/min`), edits (`15/min`), shop responses (`20/min`), shop flags (`15/min`), moderation actions (`60/min`), and public feed queries (`60/min`).

4. **Strict Customer & Moderator Privacy:**
   - Public feeds and shop owner feeds mask customer identity via `maskReviewerName` (e.g., `Aarav V.`), excluding email, phone, and residential info.
   - Shop responses containing email addresses or phone numbers are blocked by `sanitizeAndGuardShopResponseText`.
   - Internal `moderation_reason` notes are restricted to Super Admin workflows and never leaked in customer notifications or public JSON payloads.
   - `assertNoReviewCommercialLeak` guarantees zero pricing, discount, or margin fields appear in review responses.
