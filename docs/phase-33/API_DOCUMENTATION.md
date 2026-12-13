# BuildMyRig – Phase 33 API Documentation

All endpoints follow BuildMyRig `{ ok, data | error, meta: { requestId, timestamp } }` response envelopes (`src/lib/api/response.ts`), enforce Zod input validation (`src/lib/validation/reviews.ts`), enforce rate limiting (`enforceRateLimit`), and apply `assertSameOrigin` on every state-mutating request.

## Public Endpoints

### `GET /api/v1/shops/[slug]/reviews`
- **Auth:** Public (approved, active shops only).
- **Query Params:** `rating` (`1`–`5`), `sort` (`newest | oldest | rating_desc | rating_asc`), `page`, `pageSize` (`<=40`).
- **Response:** `{ shopId, summary, reviews, pagination }` containing strictly `PUBLISHED` reviews with masked reviewer names and shop responses.

## Customer Endpoints (`CUSTOMER`)

### `GET /api/v1/reviews`
- **Auth:** `requireRole(["CUSTOMER"])`.
- **Response:** List of customer's own submitted reviews (`CustomerOwnReviewDto[]`) across all statuses.

### `POST /api/v1/reviews`
- **Auth:** `requireRole(["CUSTOMER"])` + CSRF `assertSameOrigin`.
- **Body:** `{ enquiryId, shopId, overallRating, communicationRating?, availabilityRating?, serviceRating?, enquiryHandlingRating?, title?, reviewText }`.
- **Validation:** Verifies enquiry ownership, shop match, `COMPLETED` state, no duplicate review, 1–5 bounds, and abuse heuristics (`201 Created`).

### `PATCH /api/v1/reviews/[id]`
- **Auth:** `requireRole(["CUSTOMER"])` + CSRF `assertSameOrigin`.
- **Body (Edit):** `{ overallRating?, ..., title?, reviewText? }` — permitted on `PENDING_MODERATION` or `PUBLISHED` up to 3 edits; resets status to moderation (`PENDING_MODERATION` or `FLAGGED`).
- **Body (Reconsideration):** `{ action: "RECONSIDERATION", details }` — permitted on `REJECTED` or `HIDDEN` reviews; creates an open report for Super Admin review.

## Shop Owner Endpoints (`SHOP_OWNER`)

### `GET /api/v1/shop/reviews`
- **Auth:** `requireShopPermission("SHOP_REVIEW_VIEW")` (scoped strictly to `context.shopId`).
- **Response:** `{ summary, analytics, reviews, pagination }` for `PUBLISHED` reviews of the authenticated shop.

### `POST /api/v1/shop/reviews/[id]/respond`
- **Auth:** `requireShopPermission("SHOP_REVIEW_RESPOND")` + CSRF `assertSameOrigin`.
- **Body:** `{ responseText }` (5–1200 chars; PII blocked). Creates or updates 1 response per published review.

### `POST /api/v1/shop/reviews/[id]/flag`
- **Auth:** `requireShopPermission("SHOP_REVIEW_FLAG")` + CSRF `assertSameOrigin`.
- **Body:** `{ reasonCategory, details }`. Records a report in `shop_review_reports` and sets review status to `FLAGGED` for Super Admin review.

## Super Admin Endpoints (`SUPER_ADMIN`)

### `GET /api/v1/admin/reviews`
- **Auth:** `requireSuperAdmin()`.
- **Query Params:** `status` (`ALL | PENDING_MODERATION | PUBLISHED | REJECTED | HIDDEN | FLAGGED`), `shopId`, `q`, `page`, `pageSize`.
- **Response:** `{ reviews, analytics, pagination }`.

### `POST /api/v1/admin/reviews/[id]/moderate`
- **Auth:** `requireSuperAdmin()` + CSRF `assertSameOrigin`.
- **Body:** `{ action: "PUBLISH" | "REJECT" | "HIDE" | "RESTORE", reason? }` (`reason` required for `REJECT` / `HIDE`).
