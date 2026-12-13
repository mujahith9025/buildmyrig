# BuildMyRig – Phase 25 Shop-Tenant Data Isolation & Privacy

## 1. Multi-Layered Isolation Architecture

1. **PostgreSQL Row Level Security ([0012_phase25_shop_enquiry_inbox.sql](file:///d:/My%20Project/BuildMyRig/supabase/migrations/0012_phase25_shop_enquiry_inbox.sql)):**
   - `public.enquiry_internal_notes` has **zero customer RLS policies**—only active shop members (`OWNER`, `MANAGER`, `STAFF`) matching `has_shop_member_role(shop_id, ...)` or `is_super_admin()` can read or insert shop notes.
   - `enquiries` `UPDATE` and `enquiry_status_history`/`enquiry_activities` `INSERT` policies verify active shop membership on the target row's `shop_id`.
2. **Server-Side Service Scoping ([shop-enquiry.service.ts](file:///d:/My%20Project/BuildMyRig/src/services/shop-enquiry.service.ts)):**
   - Every query, count, status change, follow-up update, and note query filters `.eq("shop_id", scoped.shopId)` sourced solely from the verified server session (`assertShopPermission`)—never trusting browser parameters.
   - Probing another shop's enquiry UUID or reference code consistently fails with `404 NOT_FOUND`.
3. **Anti-Spoof & Role Redaction:**
   - `assertNoClientCrossShopSpoofFields` rejects `shopId`, `shop_id`, `customerId`, `customer_id`, `authorUserId` (`403 FORBIDDEN`).
   - `STAFF` roles automatically receive masked customer phone and email (`piiRedacted: true`, `phoneCallable: null`, `whatsappToCustomerUrl: null`) while `OWNER`/`MANAGER` receive full customer contact information strictly for their own shop's enquiries.
