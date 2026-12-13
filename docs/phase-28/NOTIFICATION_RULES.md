# Phase 28 – Shop Internal Reminder Notification Rules

## Trigger Endpoint & Service
- Endpoint: `POST /api/v1/shop/reminders/sync` (`SHOP_ENQUIRY_VIEW`)
- Service: `generateShopInternalReminders` (`src/services/shop-followup.service.ts`)

## Evaluated Internal Reminder Categories

| Event Type | Trigger Condition | Recipient Scope | Deduplication Key (Per Day) |
| :--- | :--- | :--- | :--- |
| `SHOP_FOLLOWUP_OVERDUE` | Pending follow-up with `scheduled_for < now` | Assigned member (or acting shop user) | `shop-rem:${shopId}:overdue:${followUpId}:${YYYY-MM-DD}` |
| `SHOP_FOLLOWUP_DUE_TODAY` | Pending follow-up scheduled between `now` and end of today | Assigned member (or acting shop user) | `shop-rem:${shopId}:today:${followUpId}:${YYYY-MM-DD}` |
| `SHOP_QUOTATION_FOLLOWUP_APPROACHING` | Pending `FOLLOW_UP_ON_QUOTATION` due within 24 hours | Assigned member (or acting shop user) | `shop-rem:${shopId}:quote:${followUpId}:${YYYY-MM-DD}` |
| `SHOP_ENQUIRY_INACTIVE` | Active non-quote/non-confirmed enquiry with no shop activity for `> 72h` | Shop team | `shop-rem:${shopId}:inactive:${enquiryId}:${YYYY-MM-DD}` |
| `SHOP_PENDING_CUSTOMER_DECISION` | `QUOTATION_SHARED` enquiry waiting `> 5 days` | Shop team | `shop-rem:${shopId}:decision:${enquiryId}:${YYYY-MM-DD}` |

All reminders store `target_role: 'SHOP_OWNER'` inside `public.notifications` with `delivery_channel: 'IN_APP'`. Automated WhatsApp outreach or unsolicited customer messages are strictly prohibited.
