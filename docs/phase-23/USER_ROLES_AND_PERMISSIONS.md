# BuildMyRig – Phase 23 Enquiry Roles, Ownership & Permissions

## 1. Access Matrix

| Role | Create Enquiry | View Own Enquiries | View Other Customers' Enquiries | View Shop's Own Enquiries | View Other Shops' Enquiries | Modify Status / Internal Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `CUSTOMER` | Yes (own active builds only) | Yes (`customer_id === auth.uid()`) | **Denied** (`404 NOT_FOUND` + RLS) | **Denied** | **Denied** | **Denied** (`assertNoClientEnquirySpoofFields`) |
| `SHOP_OWNER` (Owner/Manager/Staff) | **Denied** (`403 FORBIDDEN`) | N/A | **Denied** | Yes (via RLS `has_shop_member_role`) | **Denied** (RLS tenant isolation) | Handled in Shop Dashboard phases (status only via authorized shop endpoints) |
| `SUPER_ADMIN` | **Denied** (`403 FORBIDDEN` on customer submit) | N/A | Read audit/overview per platform governance | Read via `is_super_admin()` RLS | Read via `is_super_admin()` RLS | Platform oversight only |
| Unauthenticated / Anonymous | **Denied** (`401`/`307`) | **Denied** (`307` -> `/login`) | **Denied** | **Denied** | **Denied** | **Denied** |

## 2. Reference ID Guessing Prevention

- Public reference codes (`BMR-ENQ-YYYY-XXXXXX`) use CSPRNG bytes (`randomBytes(6)`) over a 32-character alphabet rather than incremental sequence integers.
- Lookup endpoints reject invalid formats (`400`) and scope all queries strictly by `customer_id = context.userId` so probing another customer's reference code returns `404 NOT_FOUND` identically to non-existent records.
