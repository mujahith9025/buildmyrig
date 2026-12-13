# Phase 26 – Quotation Workflow & Price Privacy Compliance

## Design Principle

BuildMyRig coordinates pre-purchase configuration and shop consultation **without** storing, computing, or displaying monetary prices, discounts, tax breakdowns, or build totals anywhere in customer views or customer-visible APIs.

## Recording `QUOTATION_SHARED`

1. Only Shop `OWNER` or `MANAGER` (`SHOP_ENQUIRY_STATUS_TERMINAL`) can transition an enquiry from `CONTACTED` or `UNDER_DISCUSSION` to `QUOTATION_SHARED`.
2. In `ShopEnquiryDetailClient`, selecting `Quotation Shared` opens a modal workflow (`Dialog`) that:
   - Clearly warns that quotation pricing/totals are shared directly with the customer offline (phone/WhatsApp/email/in-store) and are never stored or displayed in BuildMyRig.
   - Captures an optional non-monetary `quotationRef` (e.g., `QTN-2026-0412`, sanitized against `<`/`>`) and an optional status note.
3. Server-side persistence updates:
   - `enquiries.status = 'QUOTATION_SHARED'`
   - `enquiries.quotation_shared_at` & `enquiries.quotation_shared_by`
   - `enquiries.quotation_ref`
   - `enquiry_status_history`, `enquiry_activities`, `audit_logs`, and a customer-safe notification.

## Quotation Revision Loop

If the customer asks to swap components after reviewing an external quotation, the Shop `OWNER`/`MANAGER` can move the enquiry from `QUOTATION_SHARED` back to `UNDER_DISCUSSION` cleanly through the validated state machine before marking a new quotation or moving to `CONFIRMED`.

## Privacy Verification

- Customer notifications for `ENQUIRY_QUOTATION_SHARED` announce only that the shop recorded a shared quotation for their build name; `quotation_ref`, `internal_quote_ref`, and private shop notes are strictly excluded from `notifications` and customer API responses.
