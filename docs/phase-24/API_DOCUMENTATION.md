# BuildMyRig – Phase 24 WhatsApp Handoff API Documentation

Implemented at [src/app/api/v1/enquiries/[id]/whatsapp/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/enquiries/%5Bid%5D/whatsapp/route.ts).

## 1. `GET /api/v1/enquiries/[id]/whatsapp`

- **Auth:** `CUSTOMER` (`401`/`403` otherwise); strict ownership scoped inside `getCustomerEnquiryDetail()` (`404 NOT_FOUND` if another user's enquiry).
- **Behavior:**
  - Inspects approved active shop status and validates public `whatsapp_number` via `validateAndNormalizeShopWhatsApp()`.
  - Builds sanitized prefilled Click-to-Chat message directly from the persisted enquiry snapshot (`generateEnquiryWhatsAppMessage`).
  - Returns `EnquiryWhatsAppHandoffDto` (`available`, `unavailableReason`, `clickToChatUrl` or `null`, `previewMessage`, `isCompact`, `charCount`, `encodedLength`, `shopPublicContact`, `tracking`, `deliveryDisclaimer`) wrapped in `assertCustomerPricePrivacy()`.

## 2. `POST /api/v1/enquiries/[id]/whatsapp`

- **Protections:** `assertSameOrigin(request)`, `requireRole(["CUSTOMER"])`, `enforceRateLimit(..., 30, 60_000)`, `assertNoCommercialFields`, `assertNoClientWhatsAppSpoofFields`.
- **Request Body (`whatsappActionRequestSchema`):**
  ```json
  {
    "event": "CLICKED_OPEN"
  }
  ```
  Allowed `event` values: `"LINK_GENERATED" | "CLICKED_OPEN" | "CUSTOMER_REPORTED_SENT"`.
- **Behavior:**
  - `LINK_GENERATED`: Records `WHATSAPP_LINK_GENERATED` activity and `whatsapp_url_generated_at` timestamp; status stays `NEW`.
  - `CLICKED_OPEN`: Records `WHATSAPP_OPEN_INITIATED`, increments `whatsapp_open_count`, transitions `NEW -> WHATSAPP_INITIATED` cleanly (`enquiry_status_history` + `audit_logs`), returns fresh Click-to-Chat URL and updated enquiry detail.
  - `CUSTOMER_REPORTED_SENT`: Records `WHATSAPP_CUSTOMER_REPORTED_SENT` and stamps `customer_confirmed_sent_at` strictly as customer-reported without promoting status to `CONTACTED`.
  - Rejects `409 CONFLICT` when the selected shop is suspended/inactive and `400 VALIDATION_ERROR` when generating links without a valid public shop WhatsApp number.
