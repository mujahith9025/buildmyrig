# BuildMyRig – Phase 22 Final Build Summary & Preparation API Documentation

All endpoints enforce `requireRole(["CUSTOMER"])`, strict customer ownership (`customer_id === context.userId`), CSRF origin checks (`assertSameOrigin` on mutations), commercial price privacy guards (`assertNoCommercialFields` + `assertCustomerPricePrivacy`), and anti-spoofing guards (`assertNoClientBuildSpoofFields`).

## 1. `GET /api/v1/builder/builds/[id]/summary`

- **Handler:** [src/app/api/v1/builder/builds/[id]/summary/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/builder/builds/%5Bid%5D/summary/route.ts)
- **Service:** `getFinalBuildSummary(context, buildId)`
- **Behavior:**
  - Validates UUID `[id]` and authenticates owning customer (`404 NOT_FOUND` if missing or owned by another user).
  - Re-validates shop public status (`ACTIVE`, `SUSPENDED`, `UNAVAILABLE`, `NOT_SELECTED`), live master component approval, live shop inventory stock, and Phase 21 compatibility + PSU calculator results.
  - Merges saved `customer_requirements` with profile autofill (`getCustomerEnquiryAutofill`).
  - Returns `FinalBuildSummaryDto` wrapped in `{ ok: true, data, meta }` with zero commercial pricing fields.

## 2. `PUT /api/v1/builder/builds/[id]/prepare` (Save Requirements Draft)

- **Handler:** [src/app/api/v1/builder/builds/[id]/prepare/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/builder/builds/%5Bid%5D/prepare/route.ts)
- **Request Body (`prepareBuildSummaryRequestSchema`):**
  ```json
  {
    "expectedVersion": 1,
    "prepareSnapshot": false,
    "acknowledgeManualReview": false,
    "requirements": {
      "intendedUsage": "Docker & 1440p gaming",
      "gamingRequirements": "Cyberpunk 2077 Ultra",
      "preferredSoftware": "VS Code, Blender",
      "expectedPurchaseTimeframe": "WITHIN_2_WEEKS",
      "contactOverride": {
        "fullName": "Aarav Verma",
        "phone": "+919876543210",
        "email": "aarav@buildmyrig.in",
        "city": "Bengaluru",
        "pincode": "560002"
      }
    }
  }
  ```
- **Behavior:** Saves `customer_requirements` to `public.pc_builds` even if hardware blockers exist, preserving customer input across builder edits. Checks `expectedVersion` (`409 CONFLICT` on concurrent modification).

## 3. `POST /api/v1/builder/builds/[id]/prepare` (Validate & Prepare Stage 5 Snapshot)

- **Handler:** [src/app/api/v1/builder/builds/[id]/prepare/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/builder/builds/%5Bid%5D/prepare/route.ts)
- **Behavior:** Defaults `prepareSnapshot: true` if omitted, saves updated `requirements`, enforces zero `blockingErrors`, verifies `acknowledgeManualReview` when `readinessStatus === "MANUAL_REVIEW_REQUIRED"`, generates `PreparedEnquirySnapshot` (`snapshotVersion: "22.1.0"`), stores `prepared_snapshot` + `prepared_at` on `public.pc_builds`, writes `BUILD_PREPARED_FOR_ENQUIRY` to `audit_logs`, and returns `{ summary, prepared: true }`.
- **Stage 5 Guard:** Does **not** insert rows into `public.enquiries` and does **not** send WhatsApp messages.
