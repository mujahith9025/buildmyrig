# BuildMyRig – Review Eligibility Rules

## Database & Service Enforcement

Eligibility is validated both in `src/services/review.service.ts` (`submitCustomerReview`, `getCustomerReviewEligibilityForEnquiry`) and at the PostgreSQL trigger layer (`guard_shop_review_eligibility` in `supabase/migrations/0019_phase33_shop_reviews.sql`).

### Mandatory Conditions

1. **Authenticated Customer Role:** Caller must authenticate with active `CUSTOMER` role (`requireRole(["CUSTOMER"])`).
2. **Enquiry Ownership:** `enquiries.customer_id === context.userId` and `deleted_at IS NULL`.
3. **Shop Match & Active Approval:** `enquiries.shop_id === input.shopId`, and the target shop must remain `APPROVED` and `is_active = true`.
4. **Completed Enquiry Lifecycle State:** `isEnquiryEligibleForReview(enquiry.status)` returns `true` exclusively when `enquiry.status === "COMPLETED"`. Enquiries in `NEW`, `WHATSAPP_INITIATED`, `CONTACTED`, `UNDER_DISCUSSION`, `QUOTATION_SHARED`, `CONFIRMED`, or `CANCELLED` are blocked with HTTP `409 Conflict`.
5. **One Authentic Review per Completed Enquiry:** `shop_reviews.enquiry_id` has a database `UNIQUE` constraint and explicit service conflict check (`409 Conflict`).

## Truthful Verification Scope

- BuildMyRig represents verified enquiry completion (`verified_interaction = true`) rather than claiming proof of an external offline cash/invoice purchase.
