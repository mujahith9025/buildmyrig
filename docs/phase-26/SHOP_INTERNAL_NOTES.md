# Phase 26 – Private Shop Internal Notes

## Isolation Model

Internal notes are stored in `public.enquiry_internal_notes`, isolated by both `shop_id` and `enquiry_id`:

- **Customers**: Have zero `SELECT` RLS policy and zero API access; `enquiry.service.ts` never queries `enquiry_internal_notes` and filters out all `SHOP_NOTE_*` activity records.
- **Cross-Shop Isolation**: All queries in `src/services/shop-enquiry.service.ts` filter by `eq("shop_id", scoped.shopId)` and `eq("enquiry_id", current.id)`. Cross-shop note targets fail with HTTP `404 NOT_FOUND`.

## Role-Based Ownership Permissions

Enforced both in PostgreSQL RLS (`supabase/migrations/0013_phase26_enquiry_lifecycle.sql`) and server-side in `performShopEnquiryAction`:

- **`ADD_NOTE`**: Permitted for any active shop member with `SHOP_ENQUIRY_NOTE_ADD` (`OWNER`, `MANAGER`, `STAFF`). Stores optional `internal_quote_ref` (up to 80 chars) and optional `next_follow_up_at`.
- **`EDIT_NOTE` & `DELETE_NOTE`**:
  - `OWNER` and `MANAGER` (`SHOP_ENQUIRY_STATUS_TERMINAL`) can edit or delete any internal note belonging to their shop.
  - `STAFF` can only edit or delete notes where `author_user_id === context.userId`. Attempting to modify another user's note raises `AppError("FORBIDDEN", ..., 403)`.
- All note mutations (`ADD_NOTE`, `EDIT_NOTE`, `DELETE_NOTE`) append an audit trail event (`SHOP_NOTE_ADDED`, `SHOP_NOTE_EDITED`, `SHOP_NOTE_DELETED`) in `enquiry_activities`.
