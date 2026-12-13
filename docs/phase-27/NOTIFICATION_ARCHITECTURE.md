# Phase 27 – Notification Architecture & External Channel Configuration

## Active Delivery Channel: Persistent In-App + Live Refresh

1. **Database Persistence**: PostgreSQL `public.notifications` with RLS restricting `SELECT`/`UPDATE` strictly to `user_id = auth.uid()` (plus Super Admin governance scope).
2. **Deduplication**:
   - Server-side `dedupe_key` pre-check + unique partial index `(user_id, dedupe_key)` (`23505` safe handling in `dispatchNotification`).
   - Client-side `dedupeNotifications()` guard in `src/hooks/use-live-notifications.ts`.
3. **Real-Time Updates + Polling Fallback (`useLiveNotifications`)**:
   - When Supabase browser env vars are configured and the customer session is active, subscribes via Supabase Realtime (`postgres_changes`) filtered strictly to `user_id=eq.${userId}` (`notifications`) and `customer_id=eq.${userId}` (`enquiries`), protected by PostgreSQL RLS.
   - If Realtime is unavailable or encounters `CHANNEL_ERROR` / `TIMED_OUT` / `CLOSED`, automatically falls back to visibility-aware polling + window focus revalidation.

## External Channels (Email & Web Push Provider Interface)

Implemented in `src/lib/notifications/provider.ts`:
- `ExternalNotificationProvider` interface (`sendEmail`, `sendPush`)
- `UnconfiguredExternalNotificationProvider` + `getNotificationChannelStatus()`

### Current External Configuration Status
No third-party email API keys, SMTP servers, sender domains, or VAPID keys are hardcoded. External delivery remains inactive (`emailSent: false`, `sent: false`) until the project owner configures:

- **Transactional Email**: `RESEND_API_KEY` (or `SMTP_HOST`) and verified `EMAIL_FROM` sender address.
- **Web Push Notifications**: `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` plus a user push-subscription consent table/service worker registration in a future phase.
