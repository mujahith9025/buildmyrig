# BuildMyRig – Phase 24 WhatsApp Activity Tracking & Truthfulness Guarantees

Implemented across [supabase/migrations/0011_phase24_whatsapp_tracking.sql](file:///d:/My%20Project/BuildMyRig/supabase/migrations/0011_phase24_whatsapp_tracking.sql) and [src/services/whatsapp.service.ts](file:///d:/My%20Project/BuildMyRig/src/services/whatsapp.service.ts).

## 1. Distinct Tracked Events

| Action / Event | Database Fields Updated | `enquiry_activities.activity_type` | Verified WhatsApp Delivery? |
| --- | --- | --- | --- |
| Click-to-Chat link prepared | `whatsapp_url_generated_at` (first time) | `WHATSAPP_LINK_GENERATED` | **No** (`verifiedDelivery: false`) |
| Customer taps `Continue to WhatsApp` | `whatsapp_opened_at` (first open), increments `whatsapp_open_count`, `status: NEW -> WHATSAPP_INITIATED` | `WHATSAPP_OPEN_INITIATED` | **No** (`verifiedDelivery: false`) |
| Customer clicks `I Sent the WhatsApp Message` | `customer_confirmed_sent_at` | `WHATSAPP_CUSTOMER_REPORTED_SENT` | **No** (`source: "CUSTOMER_SELF_REPORT"`) |
| Shop independently contacts customer | Handled in Shop Dashboard phases (`CONTACTED`) | Shop-logged activity | Shop-verified action only |

## 2. Safeguards Against False Claims

- `whatsappNotice` and `deliveryDisclaimer` explicitly inform customers that opening WhatsApp only launches the client app/web tab and requires manually pressing **Send**.
- `assertNoClientWhatsAppSpoofFields()` rejects browser payloads attempting to spoof `whatsappNumber`, `clickToChatUrl`, `status`, `deliveredAt`, or `readAt` (`403 FORBIDDEN`).
- Repeated clicks increment `whatsapp_open_count` accurately without emitting duplicate `NEW -> WHATSAPP_INITIATED` history rows or misrepresenting open counts as delivered messages.
