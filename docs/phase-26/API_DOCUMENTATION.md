# Phase 26 – API Documentation

## Endpoint: `GET /api/v1/shop/enquiries/[id]`

- **Auth Guard**: `requireShopPermission("SHOP_ENQUIRY_VIEW")` + shop-scoped query (`eq("shop_id", scoped.shopId)`).
- **Phase 26 Response Additions** (`ShopEnquiryDetailDto`):
  - `version` (`number`): Current optimistic lock revision.
  - `permittedNextStatuses` (`EnquiryStatus[]`): Server-computed next valid statuses for the caller's `ShopMemberRole`.
  - `quotationSharedAt`, `quotationRef`, `confirmedAt`, `completedAt`, `cancelledAt`, `cancellationReason`, `reopenedAt`, `reopenReason`.
  - `items[].liveShopAvailability`: Live `components` + `shop_components` check (`status`, `stockStatus`, `isEnabled`, `selectable`, `masterActive`) alongside preserved `availabilityAtSubmit`.
  - `statusHistory[].changedByName` & `activities[].actorName`: Resolved display names from `profiles`.
  - `internalNotes[]`: Includes `authorName`, `updatedAt`, `canEdit`, `canDelete` computed from caller role and `authorUserId`.
  - `permissions.canReopenCancelled`: `true` when `OWNER`/`MANAGER` views a `CANCELLED` enquiry.

## Endpoint: `POST /api/v1/shop/enquiries/[id]`

- **Security**: `assertSameOrigin`, `requireShopPermission("SHOP_ENQUIRY_MANAGE")`, rate limit (`60 / 60s`), `assertNoClientCrossShopSpoofFields`, and `shopEnquiryActionSchema`.
- **Supported Actions**:
  1. `UPDATE_STATUS`: `{ action: "UPDATE_STATUS", toStatus, expectedVersion?, reason?, quotationRef? }`
     - Rejects stale `expectedVersion` (`409 CONFLICT`), invalid state jumps (`400 VALIDATION_ERROR`), missing cancellation/reopen reason `< 5` chars (`400`), or insufficient role privilege (`403 FORBIDDEN`).
  2. `ADD_NOTE`: `{ action: "ADD_NOTE", noteText, internalQuoteRef?, nextFollowUpAt? }`
  3. `EDIT_NOTE`: `{ action: "EDIT_NOTE", noteId, noteText, internalQuoteRef?, nextFollowUpAt? }` (author or `OWNER`/`MANAGER` only)
  4. `DELETE_NOTE`: `{ action: "DELETE_NOTE", noteId }` (author or `OWNER`/`MANAGER` only)
  5. `LOG_COMMUNICATION`: `{ action: "LOG_COMMUNICATION", communicationChannel, reason? }` (6 supported channels)
  6. `SCHEDULE_FOLLOW_UP`: `{ action: "SCHEDULE_FOLLOW_UP", nextFollowUpAt }`
  7. `REVALIDATE_AVAILABILITY`: `{ action: "REVALIDATE_AVAILABILITY" }`
