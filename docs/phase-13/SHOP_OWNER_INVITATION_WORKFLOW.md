# Phase 13 – Shop Owner Invitation & Registration Workflow

## 1. Super Admin Invitation System (`/admin/shops`, `POST /api/v1/admin/invitations`)

- **UI:** `Invite Shop Owner` dialog inside `src/components/admin/admin-shops-client.tsx`.
- **Supported Fields (`createInvitationSchema`):**
  - `targetEmail`: normalized recipient email.
  - `intendedShopName`: optional label shown to admins.
  - `shopId`: optional UUID associating the invitation with a pre-created shop record.
  - `expiresInDays`: integer (`1–30`, default `7`).
- **Token Security & Honest Delivery:**
  - `createShopInvitation()` generates 24 random bytes (`base64url`), stores only `SHA-256(token)` in `shop_invitations.token_hash`, prevents duplicate pending invites for the same email (`409 CONFLICT`), records an immutable `SHOP_INVITED` audit event, creates a `notifications` alert, and returns one-time `invitationUrl` (`/shop/apply?invite=...`).
  - Because no SMTP/Resend provider key is configured yet, `emailSent` is returned as `false` with an explicit `deliveryNote` instructing the admin to copy and deliver the secure link manually.
- **Expiration & Revocation:**
  - `listShopInvitations()` marks overdue `PENDING` records as `EXPIRED`.
  - `DELETE /api/v1/admin/invitations/[id]` revokes pending invitations (`REVOKED`) and logs `SHOP_INVITATION_REVOKED`.

---

## 2. Shop Registration Requests (`/shop/apply`, `POST /api/v1/auth/shop-apply`)

- Collects owner credentials, optional `inviteToken`, and full business details (`shopName`, `legalBusinessName`, `gstOrRegNo`, `contactEmail`, `contactPhone`, `whatsappNumber`, `addressLine1`, `city`, `state`, `pincode`, `acceptedTerms`).
- Rejects duplicate/conflicting active or pending shop applications sharing `whatsapp_number` or `contact_email` (`409 CONFLICT`) plus DB unique partial indexes in `supabase/migrations/0003_phase13_admin_notifications.sql`.
- When an invitation references an existing `shop_id`, links the newly created owner account to that shop instead of duplicating the shop row.
