# BuildMyRig – Phase 25 Multi-Owner & Shop Staff Permissions

Enforced in [src/lib/auth/permissions.ts](file:///d:/My%20Project/BuildMyRig/src/lib/auth/permissions.ts) and [src/services/shop-enquiry.service.ts](file:///d:/My%20Project/BuildMyRig/src/services/shop-enquiry.service.ts).

## 1. Granular Role Capability Matrix

| Capability / Permission | `OWNER` | `MANAGER` | `STAFF` |
| --- | --- | --- | --- |
| `SHOP_DASHBOARD_VIEW` | Yes | Yes | Yes |
| `SHOP_ENQUIRY_VIEW` (Own shop inbox & builds) | Yes | Yes | Yes |
| `SHOP_ENQUIRY_NOTE_ADD` (Private shop notes) | Yes | Yes | Yes |
| `SHOP_ENQUIRY_MANAGE` (Follow-up logs, basic statuses `CONTACTED` / `UNDER_DISCUSSION`) | Yes | Yes | Yes |
| `SHOP_ENQUIRY_CUSTOMER_PII_VIEW` (Unmasked phone/email, direct Call / WhatsApp links) | Yes | Yes | **No** (masked `+91••••XXXX` / `a***@domain`) |
| `SHOP_ENQUIRY_STATUS_TERMINAL` (`QUOTATION_SHARED`, `CONFIRMED`, `COMPLETED`, `CANCELLED`) | Yes | Yes | **Denied** (`403 FORBIDDEN`) |
| `SHOP_MEMBERS_MANAGE` / `SHOP_STATUS_TOGGLE` / `SHOP_SETTINGS_MANAGE` | Yes | **No** | **No** |

## 2. Suspended, Pending & Unapproved Account Protection

- Every route (`requirePageAccess(..., { requireApprovedShop: true })`), API handler (`requireShopPermission(...)`), and service helper checks `role === "SHOP_OWNER"`, `accountStatus === "ACTIVE"`, and `shopApprovalStatus === "APPROVED"` before processing any query or mutation.
