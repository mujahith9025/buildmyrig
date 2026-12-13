# BuildMyRig – Shop Review Responses

## Capabilities & Constraints

Authorized shop members (`OWNER` and `MANAGER` holding `SHOP_REVIEW_RESPOND`) can manage official public responses via `/shop/reviews` and `POST /api/v1/shop/reviews/[id]/respond`.

### Business & Security Rules

1. **One Official Response per Published Review:** Enforced by `UNIQUE (review_id)` in `public.shop_review_responses` and upsert logic in `upsertShopReviewResponse`. Existing responses may be edited respectfully without altering or deleting customer review text.
2. **Published-Only Target:** Shops may only read and respond to `PUBLISHED` reviews linked to their own authorized `shop_id`. Cross-shop attempts throw HTTP `403 Forbidden`.
3. **PII Leak Protection (`sanitizeAndGuardShopResponseText`):** Shop responses containing email addresses or phone numbers (`+91...` / 9–15 digits) are blocked with HTTP `400 Validation Error` so private customer or personal contact info is never posted publicly.
4. **Customer Notification & Audit Trail:** Publishing or updating a shop response logs `SHOP_REVIEW_RESPONDED` / `SHOP_REVIEW_RESPONSE_UPDATED` in `audit_logs` and dispatches an in-app notification to the customer linking to `/shops/[slug]#reviews`.
5. **No Self-Deletion of Negative Reviews:** Shop owners cannot delete or hide unfavorable published reviews; suspected abuse must be escalated via `POST /api/v1/shop/reviews/[id]/flag`.
