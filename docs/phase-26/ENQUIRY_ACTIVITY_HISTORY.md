# Phase 26 – Enquiry Activity History & Timeline

## Two Complementary Event Streams

1. **`enquiry_status_history`** (`from_status`, `to_status`, `changed_by_user_id`, `change_reason`, `created_at`)
   - Stores every lifecycle transition with resolved actor display names (`profiles.full_name` mapped server-side in `getShopEnquiryDetail`).
   - Preserved even when an enquiry is cancelled and subsequently reopened.

2. **`enquiry_activities`** (`activity_type`, `actor_user_id`, `actor_role`, `description`, `metadata`, `created_at`)
   - Captures customer actions (`ENQUIRY_CREATED`, `WHATSAPP_LINK_OPENED`, `CUSTOMER_REPORTED_WHATSAPP_SENT`) and shop operational events:
     - `SHOP_STATUS_UPDATED`
     - `SHOP_ENQUIRY_REOPENED`
     - `SHOP_NOTE_ADDED`
     - `SHOP_NOTE_EDITED`
     - `SHOP_NOTE_DELETED`
     - `SHOP_COMMUNICATION_LOGGED`
     - `SHOP_FOLLOW_UP_UPDATED`
     - `SHOP_AVAILABILITY_REVALIDATED`

## Communication Channels (`LOG_COMMUNICATION`)

Validated by `SHOP_COMMUNICATION_CHANNELS` in `src/lib/validation/shop-enquiry.ts`:

- `PHONE_CALL` — Called Customer
- `WHATSAPP` — WhatsApp Conversation Initiated (records manual outreach click; explicitly notes delivery is unverified)
- `CUSTOMER_CONTACTED_SHOP` — Customer Contacted Shop
- `IN_STORE_VISIT` — Customer Visited Shop
- `EMAIL` — Email Communication
- `QUOTATION_DISCUSSED` — Quotation Discussed

## Customer Privacy Isolation

`getCustomerEnquiryDetail` in `src/services/enquiry.service.ts` applies `CUSTOMER_HIDDEN_ACTIVITY_TYPES` to strictly filter out `SHOP_NOTE_ADDED`, `SHOP_NOTE_EDITED`, `SHOP_NOTE_DELETED`, `SHOP_FOLLOW_UP_UPDATED`, `SHOP_AVAILABILITY_REVALIDATED`, and `SHOP_COMMUNICATION_LOGGED`, ensuring customer timelines only reflect non-sensitive lifecycle progress and their own actions.

## Live Availability Revalidation (`REVALIDATE_AVAILABILITY`)

`getShopEnquiryDetail` computes live shop inventory availability (`components` + `shop_components`) for every submitted `enquiry_items` row without modifying `enquiry_items.availability_at_submit` or `specs_snapshot`. Triggering `REVALIDATE_AVAILABILITY` logs the live stock count breakdown into `enquiry_activities`.
