# BuildMyRig – Phase 25 Progress Report

**Phase:** Stage 5 – Phase 25 (Shop Owner Dashboard & Enquiry Inbox)  
**Status:** Complete & Verified (Awaiting Explicit User Approval Before Phase 26)

## Summary of Deliverables

- **Database Migration & Types:** [supabase/migrations/0012_phase25_shop_enquiry_inbox.sql](file:///d:/My%20Project/BuildMyRig/supabase/migrations/0012_phase25_shop_enquiry_inbox.sql) (`enquiry_internal_notes` with strict shop-member-only RLS, `next_follow_up_at` & `last_shop_activity_at` columns, shop update/insert RLS policies) + [database.types.ts](file:///d:/My%20Project/BuildMyRig/src/types/database.types.ts).
- **Permissions & Validation:** [src/lib/auth/permissions.ts](file:///d:/My%20Project/BuildMyRig/src/lib/auth/permissions.ts) (`SHOP_ENQUIRY_VIEW`, `SHOP_ENQUIRY_NOTE_ADD`, `SHOP_ENQUIRY_CUSTOMER_PII_VIEW`, `SHOP_ENQUIRY_STATUS_TERMINAL`) and [src/lib/validation/shop-enquiry.ts](file:///d:/My%20Project/BuildMyRig/src/lib/validation/shop-enquiry.ts).
- **Backend Service & API Routes:** [src/services/shop-enquiry.service.ts](file:///d:/My%20Project/BuildMyRig/src/services/shop-enquiry.service.ts), [dashboard/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/shop/dashboard/route.ts), [shop/enquiries/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/shop/enquiries/route.ts), and [shop/enquiries/[id]/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/shop/enquiries/%5Bid%5D/route.ts).
- **Shop Portal UI:** Updated [shop/dashboard/page.tsx](file:///d:/My%20Project/BuildMyRig/src/app/%28shop%29/shop/dashboard/page.tsx) & [shop-dashboard-client.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shop/shop-dashboard-client.tsx); implemented `/shop/enquiries` ([page.tsx](file:///d:/My%20Project/BuildMyRig/src/app/%28shop%29/shop/enquiries/page.tsx), [shop-enquiry-inbox-client.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shop/shop-enquiry-inbox-client.tsx)) and `/shop/enquiries/[id]` ([page.tsx](file:///d:/My%20Project/BuildMyRig/src/app/%28shop%29/shop/enquiries/%5Bid%5D/page.tsx), [shop-enquiry-detail-client.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shop/shop-enquiry-detail-client.tsx)).
- **Tests & Documentation:** [tests/unit/phase25-shop-inbox.test.ts](file:///d:/My%20Project/BuildMyRig/tests/unit/phase25-shop-inbox.test.ts), [tests/e2e/phase25-shop-inbox.spec.ts](file:///d:/My%20Project/BuildMyRig/tests/e2e/phase25-shop-inbox.spec.ts), and all 8 documentation files in `docs/phase-25/`.

## Remaining Limitations

- Dedicated `/shop/customers` CRM and `/shop/reports` analytics views remain scoped for subsequent phases (navigation links cleanly redirect/defer to `/shop/enquiries`).
- `.env.local` is not configured in local CI, so authenticated live browser flows against Supabase rely on deterministic mocked services and SSR static/redirect route verification.
