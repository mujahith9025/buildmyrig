# Phase 10 – Audit Logs UI/UX Design (`/admin/audit-logs`)

**Date:** 2026-12-11  
**Scope:** Task 9 — Read-only immutable audit trail covering all administrative, shop approval, user, catalogue, and permission mutations.  
**Immutability Rule:** `audit_logs` has zero `UPDATE` or `DELETE` controls in the UI or API and is completely inaccessible (`DENY`) to Customers and Shop Owners.

---

## 1. Audited Event Coverage (`Task 9`)

| Event Group | Tracked Actions (`audit_logs.action`) |
| :--- | :--- |
| **Administrative & Security** | `ADMIN_LOGIN_SUCCESS`, `ADMIN_MFA_CHALLENGE_FAIL`, `PLATFORM_SETTINGS_UPDATED`, `MAINTENANCE_MODE_TOGGLED` |
| **Shop Approval Actions** | `SHOP_INVITED`, `SHOP_APPROVED`, `SHOP_REJECTED`, `SHOP_SUSPENDED`, `SHOP_REACTIVATED` |
| **User Changes** | `USER_SUSPENDED`, `USER_REACTIVATED`, `USER_SESSION_REVOKED` |
| **Catalogue Changes** | `COMPONENT_CREATED`, `COMPONENT_UPDATED`, `COMPONENT_ARCHIVED`, `COMPONENT_APPROVED`, `COMPONENT_REJECTED`, `CATEGORY_UPDATED` |
| **Permission Changes** | `USER_ROLE_CHANGED`, `ROLE_PERMISSION_GRANTED`, `ROLE_PERMISSION_REVOKED` |

---

## 2. Audit Log Viewer & Diff Drawer Design

### Table / Card Fields
- **Timestamp:** Exact UTC + local IST formatted (`2026-12-11 22:30:14`, `JetBrains Mono` `tabular-nums`).
- **Acting User:** Actor name/email + Role badge (`SUPER_ADMIN` / `SHOP_OWNER` / `SYSTEM`).
- **Action Badge:** Color-coded action verb (`SHOP_APPROVED`, `USER_ROLE_CHANGED`, etc.).
- **Target Entity:** `entity_type` + truncated `entity_id` UUID (clickable link to shop/user/component if active).
- **Action Details (`Inspect` Drawer):** Opens side drawer displaying `ip_hash`, `user_agent`, and clean side-by-side **`Before State` vs `After State`** JSON diff (with all secrets/tokens scrubbed).

### Search, Filters & Export
- Filter by `Action Category`, `Acting User`, `Entity Type`, `Entity ID`, and `Date/Time Range`.
- Optional read-only **CSV / JSON Audit Export** for compliance archival (logged itself as `AUDIT_LOG_EXPORTED`).
