# BuildMyRig – Phase 23 Enquiry REST API Documentation

## 1. `GET /api/v1/enquiries`

- **Handler:** [src/app/api/v1/enquiries/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/enquiries/route.ts)
- **Auth:** `CUSTOMER` (`401`/`403` otherwise)
- **Behavior:** Lists submitted enquiries strictly filtered to `customer_id === context.userId` ordered newest first, wrapped in `assertCustomerPricePrivacy()`.

## 2. `POST /api/v1/enquiries`

- **Auth & Protections:** `assertSameOrigin(request)`, `requireRole(["CUSTOMER"])`, `enforceRateLimit(..., 20, 60_000)`, `assertNoCommercialFields`, `assertNoClientEnquirySpoofFields`.
- **Request Body (`createEnquiryRequestSchema`):**
  ```json
  {
    "buildId": "<uuid>",
    "idempotencyKey": "enq_550e8400-e29b-41d4-a716-446655440000",
    "expectedVersion": 1,
    "acknowledgeManualReview": true,
    "requirements": {
      "intendedUsage": "TypeScript & PostgreSQL server builds",
      "expectedPurchaseTimeframe": "WITHIN_2_WEEKS"
    }
  }
  ```
- **Responses:**
  - `201 Created`: `{ ok: true, data: { enquiry: CustomerEnquiryDetailDto, idempotentReplay: false } }` with `status: "NEW"` and unique `enquiryNo` (`BMR-ENQ-YYYY-XXXXXX`).
  - `200 OK`: `{ ok: true, data: { enquiry: CustomerEnquiryDetailDto, idempotentReplay: true } }` when retrying an identical `(customerId, idempotencyKey)`.
  - `400 VALIDATION_ERROR`: Blocking validation issues, missing manual-review acknowledgement, or injected price keys.
  - `403 FORBIDDEN`: Unauthenticated/non-customer role or spoofed server-managed fields (`status`, `enquiryNo`, etc.).
  - `404 NOT_FOUND`: Build absent or owned by another customer.
  - `409 CONFLICT`: Build modified concurrently (`expectedVersion` mismatch).
  - `429 RATE_LIMITED`: Sliding-window submission burst cap exceeded.

## 3. `GET /api/v1/enquiries/[id]`

- **Handler:** [src/app/api/v1/enquiries/[id]/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/enquiries/%5Bid%5D/route.ts)
- **Behavior:** Accepts UUID or `BMR-ENQ-YYYY-XXXXXX` format (`400 VALIDATION_ERROR` for sequential/malformed IDs), verifies `customer_id === context.userId` (`404 NOT_FOUND` otherwise), and returns full customer-safe configuration snapshot, items, status history, and activities.
