# Phase 27 – Customer-Visible Status Rules & Timeline

## Customer-Facing Stage Descriptions

Defined in `src/lib/enquiry/customer-visibility.ts` (`CUSTOMER_VISIBLE_STATUS_DESCRIPTIONS`):

| Status | Customer Description | Recorded Source |
| :--- | :--- | :--- |
| `NEW` | Your enquiry has been created. | Customer submission |
| `WHATSAPP_INITIATED` | You initiated the WhatsApp contact workflow. | Customer action (unverified delivery) |
| `CONTACTED` | The shop has recorded that it contacted you. | Recorded shop update |
| `UNDER_DISCUSSION` | Your requirements are being discussed. | Recorded shop update |
| `QUOTATION_SHARED` | The shop has recorded that a quotation was shared. | Recorded shop update |
| `CONFIRMED` | The enquiry has been confirmed. | Recorded shop update |
| `COMPLETED` | The enquiry has been marked completed. | Recorded shop update |
| `CANCELLED` | The enquiry has been cancelled. | Recorded shop update |

## Honesty & Accuracy Rules

1. **WhatsApp Honesty**: `WHATSAPP_INITIATED` explicitly states that the customer initiated the WhatsApp workflow and never claims message delivery or read receipts. `WHATSAPP_INITIATED` only appears in the timeline when actually reached in `statusHistory` or `status`.
2. **Recorded Shop Updates**: Transitions initiated by shop team members are clearly labeled `"Recorded shop update"` in `CustomerStatusTimeline`.
3. **Filtered Activities**: `getCustomerEnquiryDetail` and `listCustomerEnquiries` strip `CUSTOMER_HIDDEN_ACTIVITY_TYPES`:
   - `SHOP_NOTE_ADDED`
   - `SHOP_NOTE_EDITED`
   - `SHOP_NOTE_DELETED`
   - `SHOP_FOLLOW_UP_UPDATED`
   - `SHOP_AVAILABILITY_REVALIDATED`
   - `SHOP_COMMUNICATION_LOGGED`
