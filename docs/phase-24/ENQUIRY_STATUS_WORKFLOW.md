# BuildMyRig – Phase 24 Enquiry Status Workflow Rules

Enforced in [src/services/whatsapp.service.ts](file:///d:/My%20Project/BuildMyRig/src/services/whatsapp.service.ts) alongside [src/components/shared/status-badge.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shared/status-badge.tsx).

## 1. Status Transitions Governed by Customer WhatsApp Actions

| Current Status | Action Triggered | Resulting Status | Status History Entry Created? |
| --- | --- | --- | --- |
| `NEW` | `LINK_GENERATED` | Remains **`NEW`** | No |
| `NEW` | `CLICKED_OPEN` | Transitions to **`WHATSAPP_INITIATED`** | Yes (`NEW -> WHATSAPP_INITIATED`: "Customer opened WhatsApp Click-to-Chat link (delivery/contact unverified).") |
| `WHATSAPP_INITIATED` | Repeated `CLICKED_OPEN` | Remains **`WHATSAPP_INITIATED`** | No (increments `whatsapp_open_count`) |
| `NEW` / `WHATSAPP_INITIATED` | `CUSTOMER_REPORTED_SENT` | Status **unchanged** (`NEW` or `WHATSAPP_INITIATED`) | No (recorded cleanly in `enquiry_activities` + `customer_confirmed_sent_at`) |

## 2. Forbidden Automatic Transitions

- Customer WhatsApp handoff events **never** mark an enquiry as `CONTACTED`, `UNDER_DISCUSSION`, `QUOTATION_SHARED`, `CONFIRMED`, or any unapproved `Sent` / `Delivered` / `Read` label.
- Subsequent pipeline stages (`CONTACTED` onward) remain strictly reserved for authorized Shop Owner operations when independent follow-up occurs.
