# Phase 13 – Administrative Audit Logs (`/admin/audit-logs`)

## 1. Recorded Administrative & Governance Actions

| Action Verb | Trigger Point | Entity Type | Recorded Metadata |
| --- | --- | --- | --- |
| `SHOP_INVITED` | `createShopInvitation()` | `shop_invitations` | `target_email`, `shop_id`, `expires_at`, actor ID & role |
| `SHOP_INVITATION_REVOKED` | `revokeShopInvitation()` | `shop_invitations` | `before_state` (`PENDING`) -> `after_state` (`REVOKED`) |
| `SHOP_APPLICATION_SUBMITTED` | `applyForShopOwner()` | `shops` | `approval_status: PENDING_APPROVAL`, `invited`, `linkedShopId` |
| `SHOP_APPROVED` | `reviewShopApplication("APPROVE")` | `shops` | `before_state` & `after_state`, acting `SUPER_ADMIN` |
| `SHOP_INFO_REQUESTED` | `reviewShopApplication("REQUEST_INFO")` | `shops` | `before_state` & `after_state` with admin request note |
| `SHOP_REJECTED` | `reviewShopApplication("REJECT")` | `shops` | `before_state` & `after_state` with rejection reason |
| `SHOP_SUSPENDED` | `reviewShopApplication("SUSPEND")` | `shops` | `before_state` & `after_state` with suspension reason |
| `SHOP_REACTIVATED` | `reviewShopApplication("REACTIVATE")` | `shops` | `before_state` & `after_state` with reactivation note |
| `USER_SUSPENDED` / `USER_REACTIVATED` | `updateUserAccountStatus()` | `profiles` | `before_state`, `after_state`, mandatory reason |
| `USER_ROLE_CHANGED` | `updateUserRole()` | `profiles` | `before_state.role` -> `after_state.role`, mandatory reason |

---

## 2. Immutability & Access Controls

- `public.audit_logs` enables RLS (`SELECT` strictly restricted to `public.is_super_admin()`).
- SQL migration `0003_phase13_admin_notifications.sql` explicitly revokes `UPDATE` and `DELETE` from `anon` and `authenticated`.
- UI ([admin-audit-logs-client.tsx](file:///d:/My%20Project/BuildMyRig/src/components/admin/admin-audit-logs-client.tsx)) and API (`GET /api/v1/admin/audit-logs`) expose strictly read-only search and inspection views.
