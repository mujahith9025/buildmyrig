# BuildMyRig – Review Moderation Workflow

## Moderation Lifecycle States

Defined by PostgreSQL enum `review_moderation_status` (`src/types/database.types.ts` & `0019_phase33_shop_reviews.sql`):

- `PENDING_MODERATION`: Initial state for eligible newly submitted or customer-edited reviews passing automated abuse screening. Excluded from public shop ratings and counts.
- `PUBLISHED`: Approved by a Super Admin (`PUBLISH` / `RESTORE`). Included in public shop rating summaries, public review feeds, and shop-owner review inboxes.
- `REJECTED`: Denied by a Super Admin with a mandatory `moderation_reason` (`>= 3` chars). Excluded from public views; customer receives a neutral status notification without exposing private internal moderation notes.
- `HIDDEN`: Removed from public view by a Super Admin with a mandatory documented `moderation_reason`; can later be restored via `RESTORE`.
- `FLAGGED`: Triggered automatically by URL/spam screening, burst velocity checks, or shop-owner abuse reports (`flagShopReview`). Routed directly to the Super Admin moderation queue (`/admin/reviews`).

## Moderation Actions (`POST /api/v1/admin/reviews/[id]/moderate`)

| Action | Resulting Status | Reason Requirement | Side Effects |
|---|---|---|---|
| `PUBLISH` | `PUBLISHED` | Optional | Marks open reports `DISMISSED`, records `REVIEW_MODERATED` audit log, notifies customer & shop owner. |
| `REJECT` | `REJECTED` | Required (`>= 3` chars) | Marks open reports `REVIEWED`, records audit log, notifies customer neutrally. |
| `HIDE` | `HIDDEN` | Required (`>= 3` chars) | Marks open reports `REVIEWED`, removes review from public ratings immediately. |
| `RESTORE` | `PUBLISHED` | Optional | Re-publishes previously hidden/rejected review and recalculates public rating aggregates. |

## Fairness Guarantee

Honest 1-star and 2-star reviews without URLs, PII, or spam follow the identical moderation rules as positive 5-star reviews.
