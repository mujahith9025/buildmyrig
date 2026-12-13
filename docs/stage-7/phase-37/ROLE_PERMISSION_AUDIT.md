# BuildMyRig – Three-Role Permission Audit

## Canonical Roles Verified (`src/types/database.types.ts` & `src/lib/auth/permissions.ts`)

1. **`CUSTOMER`:**
   - **Allowed:** Own profile & addresses, shop discovery, public catalogue browsing, PC Builder & Compatibility checks, own `pc_builds`, own `enquiries`, own WhatsApp handoffs, own `notifications`, own completed-enquiry reviews, and own saved comparisons.
   - **Denied:** Public registration of `SHOP_OWNER`/`SUPER_ADMIN`, accessing other customers' builds/enquiries (`403`), accessing `/shop/*` or `/admin/*` (`307`/role guard), reading `shop_component_commercials`.

2. **`SHOP_OWNER` (Sub-roles via `shop_members.member_role`: `OWNER`, `MANAGER`, `STAFF`):**
   - Requires `shopApprovalStatus === "APPROVED"` (`assertApprovedShopAccess`); `PENDING_APPROVAL`, `REJECTED`, and `SUSPENDED` shops are restricted to `/shop/pending`.
   - `OWNER` & `MANAGER`: manage shop profile/assets, stock inventory/movements/reservations, enquiries & terminal statuses, follow-ups, customer PII (`SHOP_ENQUIRY_CUSTOMER_PII_VIEW`), review responses (`SHOP_REVIEW_RESPOND`), review flagging (`SHOP_REVIEW_FLAG`), and report exports. `OWNER` additionally toggles shop operational status (`SHOP_STATUS_TOGGLE`), manages members (`SHOP_MEMBERS_MANAGE`), and edits shop settings.
   - `STAFF`: dashboard, inventory stock edits, enquiry management/notes, and view-only published reviews (`SHOP_REVIEW_VIEW`); explicitly blocked from commercial prices, customer email/phone PII (`maskReviewerName`), deleting/responding to reviews, and exporting reports.
   - Phase 37 Remediation (`SEC-003`): Locked `POST /api/v1/profile/deactivate` strictly to `CUSTOMER` role so `SHOP_OWNER` and `SUPER_ADMIN` cannot bypass deactivation guards.

3. **`SUPER_ADMIN`:**
   - **Allowed:** Shop approvals/suspensions/reactivations, invitation links, user status/role governance, master component & category approvals, platform analytics, review moderation (`PUBLISH`/`REJECT`/`HIDE`/`RESTORE`), audit log inspection, and `/admin/settings`.
   - **Denied:** Unauthenticated/non-admin access (`requireSuperAdmin`), public registration into admin role (`403`), commercial self-pricing manipulation in customer portals.
