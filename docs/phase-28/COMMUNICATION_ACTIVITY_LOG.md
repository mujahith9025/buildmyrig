# Phase 28 – Communication Activity Log & Visibility Separation

## Two-Tier Visibility Architecture

Added `visibility_level` (`'CUSTOMER_VISIBLE' | 'INTERNAL'`) to `public.enquiry_activities` in `supabase/migrations/0015_phase28_followups_reports.sql`, enforced alongside `CUSTOMER_HIDDEN_ACTIVITY_TYPES` (`src/services/enquiry.service.ts`) and `classifyActivityVisibility` (`src/services/shop-followup.service.ts`).

| Activity Type | Visibility Level | Audience |
| :--- | :--- | :--- |
| `ENQUIRY_CREATED` | `CUSTOMER_VISIBLE` | Customer & Shop |
| `WHATSAPP_LINK_OPENED` | `CUSTOMER_VISIBLE` | Customer & Shop |
| `CUSTOMER_REPORTED_WHATSAPP_SENT` | `CUSTOMER_VISIBLE` | Customer & Shop |
| `SHOP_STATUS_UPDATED` / `SHOP_ENQUIRY_REOPENED` | `CUSTOMER_VISIBLE` | Customer & Shop (safe status description only) |
| `SHOP_COMMUNICATION_LOGGED` | `INTERNAL` | Shop Only |
| `SHOP_FOLLOW_UP_CREATED` / `COMPLETED` / `RESCHEDULED` / `CANCELLED` / `UPDATED` | `INTERNAL` | Shop Only |
| `SHOP_NOTE_ADDED` / `EDITED` / `DELETED` | `INTERNAL` | Shop Only |
| `SHOP_AVAILABILITY_REVALIDATED` | `INTERNAL` | Shop Only |

Every activity displays actor details, timestamp, description, and an explicit `Customer-visible` vs `Internal` badge in `ShopEnquiryDetailClient`, while `getCustomerEnquiryDetail` strictly filters out every `INTERNAL` event.
