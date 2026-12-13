# BuildMyRig – Phase 33 User Roles & Permissions

## Role Matrix

| Capability | Public / Anonymous | Customer | Shop `STAFF` | Shop `OWNER` / `MANAGER` | Super Admin |
|---|---|---|---|---|---|
| View `PUBLISHED` shop reviews & ratings | Yes | Yes | Yes (own shop) | Yes (own shop) | Yes |
| Submit review on own `COMPLETED` enquiry | No | Yes | No | No | No |
| Edit own `PENDING_MODERATION`/`PUBLISHED` review (max 3x) | No | Yes | No | No | No |
| Request moderation reconsideration (`REJECTED`/`HIDDEN`) | No | Yes | No | No | No |
| View pending/rejected/hidden reviews on shop | No | Own only | No | No | Yes |
| View shop-scoped `PUBLISHED` reviews (`/shop/reviews`) | No | No | Yes (`SHOP_REVIEW_VIEW`) | Yes (`SHOP_REVIEW_VIEW`) | Yes |
| Post/edit official shop review response | No | No | No | Yes (`SHOP_REVIEW_RESPOND`) | No |
| Report/flag abuse on published shop review | No | No | No | Yes (`SHOP_REVIEW_FLAG`) | No |
| Self-delete or hide unfavorable reviews | No | No | No | No | Moderate via audit trail |
| Moderate reviews (`PUBLISH`/`REJECT`/`HIDE`/`RESTORE`) | No | No | No | No | Yes (`requireSuperAdmin`) |
| Inspect platform review & burst analytics | No | No | No | No | Yes |

## RLS & Backend Enforcement

- `src/lib/auth/permissions.ts`: Added `SHOP_REVIEW_VIEW`, `SHOP_REVIEW_RESPOND`, and `SHOP_REVIEW_FLAG` to `ShopPermission` matrix (`OWNER`/`MANAGER`: all 3; `STAFF`: `SHOP_REVIEW_VIEW` only).
- `supabase/migrations/0019_phase33_shop_reviews.sql`: Enables PostgreSQL RLS on `shop_reviews`, `shop_review_responses`, and `shop_review_reports`, restricting public `SELECT` strictly to `status = 'PUBLISHED'`, customer `ALL` to `customer_id = auth.uid()`, and shop operations via `public.has_shop_member_role(...)`.
