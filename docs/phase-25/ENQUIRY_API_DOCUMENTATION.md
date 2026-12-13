# BuildMyRig – Phase 25 Shop Enquiry API Documentation

All endpoints enforce `requireShopPermission(...)`, strict `.eq("shop_id", scoped.shopId)` tenant isolation, CSRF `assertSameOrigin`, sliding-window rate limiting (`60` actions / `60s`), and `assertNoClientCrossShopSpoofFields`.

## 1. `GET /api/v1/shop/dashboard`

- **Handler:** [src/app/api/v1/shop/dashboard/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/shop/dashboard/route.ts)
- Returns shop profile completion, active team count, optional inventory summary, and live `enquiryMetrics` (`ShopEnquiryDashboardMetricsDto`) scoped exclusively to `scoped.shopId`.

## 2. `GET /api/v1/shop/enquiries`

- **Handler:** [src/app/api/v1/shop/enquiries/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/shop/enquiries/route.ts)
- **Permission:** `SHOP_ENQUIRY_VIEW`
- **Query Params (`shopEnquiryFilterSchema`):** `q`, `status`, `purpose`, `dateFilter` (`ALL` | `TODAY` | `LAST_7_DAYS` | `LAST_30_DAYS`), `followUpFilter` (`ALL` | `DUE_OR_OVERDUE` | `SCHEDULED` | `NONE`), `sort` (`newest` | `oldest` | `recently_updated`), `page`, `pageSize` (1..30).

## 3. `GET /api/v1/shop/enquiries/[id]`

- **Handler:** [src/app/api/v1/shop/enquiries/[id]/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/shop/enquiries/%5Bid%5D/route.ts)
- **Permission:** `SHOP_ENQUIRY_VIEW`
- Resolves UUID or `BMR-ENQ-YYYY-XXXXXX` strictly within `scoped.shopId` (`404 NOT_FOUND` for another shop's enquiries), returning configuration items, status history, WhatsApp/activity events, private `enquiry_internal_notes`, role flags, and PII-respecting outreach links.

## 4. `POST /api/v1/shop/enquiries/[id]`

- **Permission:** `SHOP_ENQUIRY_MANAGE` (+ `SHOP_ENQUIRY_NOTE_ADD` for notes, `SHOP_ENQUIRY_STATUS_TERMINAL` for terminal status transitions)
- **Body (`shopEnquiryActionSchema`):**
  - `action: "UPDATE_STATUS"` (`toStatus`, optional `reason`)
  - `action: "ADD_NOTE"` (`noteText`, optional `internalQuoteRef`, optional `nextFollowUpAt`)
  - `action: "LOG_COMMUNICATION"` (`communicationChannel`: `"PHONE_CALL" | "WHATSAPP" | "EMAIL" | "IN_STORE"`, optional `reason`)
  - `action: "SCHEDULE_FOLLOW_UP"` (`nextFollowUpAt`)
