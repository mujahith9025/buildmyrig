# Phase 13 – Notification System (`notifications` Table & Delivery Disclosure)

## 1. Architecture (`src/services/notification.service.ts`)

- Uses Phase 04 `public.notifications` table (defined in `supabase/migrations/0003_phase13_admin_notifications.sql`) supporting both user-targeted alerts (`user_id`) and broadcast admin governance alerts (`target_role = 'SUPER_ADMIN'`).
- **Events Dispatched in Phase 13:**
  - `INVITATION_CREATED` (`target_role: 'SUPER_ADMIN'`)
  - `INVITATION_ACCEPTED` (`target_role: 'SUPER_ADMIN'`)
  - `NEW_SHOP_APPLICATION` (`target_role: 'SUPER_ADMIN'`)
  - `SHOP_APPROVED`, `SHOP_REJECTED`, `SHOP_INFO_REQUESTED`, `SHOP_SUSPENDED`, `SHOP_REACTIVATED` (targeted to owner `user_id`)
  - `USER_SUSPENDED`, `USER_REACTIVATED` (targeted to target `user_id`)

---

## 2. Honest Email & Push Delivery Policy (`Task 9`)

- BuildMyRig does **not** have an active SMTP (`SMTP_HOST`) or Resend (`RESEND_API_KEY`) integration configured in `.env.local`.
- Consequently, `dispatchNotification()` explicitly stores:
  - `delivery_channel = 'IN_APP'`
  - `email_sent = false`
  - `delivery_note = 'Email delivery provider not configured; stored as in-app notification only.'`
- Both `/admin/dashboard` and the `/admin/shops` Invitation dialog prominently disclose this state instead of claiming unverified email or push delivery.
- Super Admins can inspect and mark admin notifications read via `GET/PATCH /api/v1/admin/notifications` and `/admin/dashboard`.
