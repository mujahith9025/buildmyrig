# BuildMyRig – Phase 24 WhatsApp Enquiry Message Template

Generated strictly server-side or symmetrically from persisted enquiry snapshots via `generateEnquiryWhatsAppMessage()` in [src/lib/whatsapp/message-builder.ts](file:///d:/My%20Project/BuildMyRig/src/lib/whatsapp/message-builder.ts). Client-supplied custom hardware lists or price strings are never injected into the Click-to-Chat payload.

## 1. Message Sections

1. **Introduction:** `*BuildMyRig Custom PC Enquiry*`, `Enquiry Ref: *BMR-ENQ-YYYY-XXXXXX*`, `Hello <Shop Name> Team,`, optional sanitized `whatsapp_greeting`.
2. **Customer Details:** Customer full name, phone number, city & PIN code (omitted gracefully when absent).
3. **PC Build & Hardware List:** Build name, workload purpose (`PC_BUILD_PURPOSE_LABELS`), each selected category with `Brand Model (xQty)` and top technical highlights (`architecture`, `chipset`, capacity/speed, VRAM, efficiency rating).
4. **Compatibility & Power Summary:** Compatibility label (`Compatible`, `Needs Shop Review / Advisories`, `Compatibility Conflicts Found`), estimated wattage load (`~XXXW`), recommended PSU tier (`XXXW+`), and technician review count / missing spec summary if applicable.
5. **Customer Requirements (Optional Fields Filtered Cleanly):** Intended usage, gaming goals, preferred software, compute workloads, target performance, monitor specs, special requirements, purchase timeframe (`PURCHASE_TIMEFRAME_LABELS`), and additional notes.
6. **Closing:** Requests configuration review, stock/availability confirmation, and direct customer outreach—without requesting or quoting prices inside customer payloads.

## 2. Sanitization & Compact URL Length Guard

- `sanitizeWhatsAppText()` strips ASCII control characters and collapses excessive whitespace before `encodeURIComponent()` encodes reserved `&`, `?`, `#`, and newline characters safely.
- Default length budget (`1800` chars) switches automatically to **compact mode** if exceeded—retaining **every selected component category, brand, model, quantity**, reference ID, shop name, and PSU/compatibility summary while trimming verbose secondary specs cleanly.
