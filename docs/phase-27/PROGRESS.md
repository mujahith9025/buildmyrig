# Phase 27 – Implementation Progress

## Status: Complete (Pending Approval for Phase 28)

### Completed Deliverables
1. **Database Migration, Provider Interface & Deduplication**
   - `supabase/migrations/0014_phase27_customer_notifications.sql`: Added `dedupe_key`, `destination_url`, `metadata`, unique user dedupe index, unread lookup index, and safe optional `supabase_realtime` enrollment for `notifications` and `enquiries`.
   - `src/lib/notifications/provider.ts`: Added `ExternalNotificationProvider` interface, `getNotificationChannelStatus()`, and `UnconfiguredExternalNotificationProvider` without hardcoded credentials or fake emails.
   - `src/services/notification.service.ts`: Added `dedupeKey` duplicate suppression, `destinationUrl` persistence, `listCustomerNotifications`, `markCustomerNotificationRead`, and `markAllCustomerNotificationsRead`.
2. **Customer Enquiry Filtering & Notification APIs**
   - `src/lib/validation/enquiry.ts` & `src/services/enquiry.service.ts`: Added `customerEnquiryFilterSchema`, `queryCustomerEnquiries`, `latestVisibleActivity` (filtered with `CUSTOMER_HIDDEN_ACTIVITY_TYPES`), and customer `ENQUIRY_CREATED` notification dispatch (updating `src/services/shop-enquiry.service.ts` with `dedupeKey` & `destinationUrl`).
   - Added `/api/v1/notifications`, `/api/v1/notifications/[id]/read`, `/api/v1/notifications/read-all`, and filter support on `GET /api/v1/enquiries`.
3. **Real-Time / Polling Hook, Notification Center & Customer UI**
   - `src/hooks/use-live-notifications.ts`: Supabase Realtime `postgres_changes` subscription scoped to the authenticated customer with automatic polling + visibility fallback and client deduplication (`dedupeNotifications`).
   - `src/components/customer/notification-bell.tsx`, `src/components/customer/notifications-center-client.tsx`, and `src/app/(customer)/notifications/page.tsx`: Accessible header bell badge (dormant on unauthenticated views) and persistent Notification Center.
   - `src/lib/enquiry/customer-visibility.ts`, `src/components/customer/customer-status-timeline.tsx`, `src/components/customer/my-enquiries-client.tsx`, and `src/components/customer/enquiry-detail-client.tsx`: Upgraded My Enquiries filter/search/pagination cards, vertical customer status timeline, expandable snapshot specifications, shop profile links, and live refresh.
4. **Tests & Documentation**
   - `tests/unit/phase27-customer-tracking.test.ts` (4/4 tests) & `tests/e2e/phase27-customer-tracking.spec.ts` (2/2 specs); full suite verified `82/82` Vitest, `48/48` Playwright, and `65/65` Next.js build routes passing.
   - Completed all 8 Phase 27 docs under `docs/phase-27/`.

### Next Step
- Awaiting explicit user approval before commencing **Phase 28**.
