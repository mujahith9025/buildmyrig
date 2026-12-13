# BuildMyRig – Phase 23 Enquiry Validation Rules

Enforced in [src/lib/validation/enquiry.ts](file:///d:/My%20Project/BuildMyRig/src/lib/validation/enquiry.ts) and [src/services/enquiry.service.ts](file:///d:/My%20Project/BuildMyRig/src/services/enquiry.service.ts).

## 1. Server-Side Pre-Submission Checklist (All 14 Checks)

1. Authenticated caller holds `CUSTOMER` role (`requireRole(["CUSTOMER"])`).
2. Active `CUSTOMER` profile record exists in `public.profiles` (`account_status === "ACTIVE"`).
3. Target `buildId` is a valid UUID owned by `context.userId` (`deleted_at IS NULL`).
4. Build configuration contains ≥ 1 line item and satisfies eligibility (`!DRAFT`).
5. Selected shop exists (`shop_id` present).
6. Selected shop is `APPROVED`, `is_active === true`, and `deleted_at === null`.
7. Selected components exist in master approved catalogue (`COMPONENT_DELETED_OR_UNAPPROVED` blocker if missing/archived).
8. Component quantities comply with category rules (`1..maxQuantity`, no duplicate lines).
9. Live `shop_components` stock availability re-checked (`AVAILABLE` or `LIMITED`; `COMPONENT_UNAVAILABLE_AT_SHOP` blocker if `OUT_OF_STOCK`/`DISCONTINUED`/`NOT_STOCKED`).
10. All required core categories are selected (`Processor`, `Motherboard`, `RAM`, `Storage`, `PSU`, `Cabinet`).
11. Fresh Phase 21 compatibility & PSU evaluation executed (`evaluateBuilderConfiguration`).
12. Hard `INCOMPATIBLE` rules block submission (`400 VALIDATION_ERROR`), while `NEEDS_REVIEW` items require explicit `acknowledgeManualReview: true`.
13. Customer contact snapshot validates `fullName` (≥ 2 chars), valid phone (`phoneFieldSchema`), and valid email (`emailFieldSchema`).
14. Optional customer requirements sanitized via `customerRequirementsSchema` and saved to `pc_builds` prior to validation failure so no user notes are lost on error.

## 2. Concurrency & Spoofing Prevention

- `expectedVersion` detects stale concurrent build edits across tabs (`409 CONFLICT`).
- `assertNoClientEnquirySpoofFields` blocks client attempts to supply `enquiryNo`, `status`, `customerId`, `shopId`, or WhatsApp timestamps (`403 FORBIDDEN`).
- `assertNoCommercialFields` rejects any commercial pricing key (`400 VALIDATION_ERROR`).
