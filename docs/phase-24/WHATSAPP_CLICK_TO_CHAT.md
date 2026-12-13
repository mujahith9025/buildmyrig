# BuildMyRig – Phase 24 WhatsApp Click-to-Chat Architecture

## 1. Official Click-to-Chat Integration (Tokenless & Cross-Platform)

Implemented in [src/lib/whatsapp/message-builder.ts](file:///d:/My%20Project/BuildMyRig/src/lib/whatsapp/message-builder.ts) and [src/services/whatsapp.service.ts](file:///d:/My%20Project/BuildMyRig/src/services/whatsapp.service.ts).

- **URL Format:** `https://wa.me/<waDigits>?text=<encodeURIComponent(message)>`
- **No Unofficial Automation or Tokens Required:** Opens WhatsApp on iOS/Android mobile apps, WhatsApp Desktop, and WhatsApp Web cleanly through standard browser navigation (`window.open(..., "_blank", "noopener,noreferrer")` paired with an accessible fallback `<a href>` link when pop-up blockers fire).
- **Server-Verified Shop Contact Enforcement:**
  - `validateAndNormalizeShopWhatsApp()` normalizes valid 10-digit Indian mobile numbers (`^[6-9]\d{9}$` -> `+91XXXXXXXXXX`) and validates strict E.164 format (`^\+[1-9]\d{9,14}$`).
  - Rejects empty strings, missing country codes, non-numeric noise, and repeated placeholder patterns (`9999999999`, `0000000000`).
  - Checks `shops.approval_status === 'APPROVED'`, `is_active === true`, and `deleted_at === null`.
  - When missing, invalid, or suspended, sets `available: false` and `clickToChatUrl: null`—displaying the shop's public phone and email fallback without fabricating numbers or exposing private `owner_user_id` phone records.
