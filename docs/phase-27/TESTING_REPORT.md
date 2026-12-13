# Phase 27 – Testing Report

## Verification Pipeline Summary

All automated checks passed with exit code `0` after the final code edit:

| Check | Command | Scope & Result | Timing / Metrics |
| :--- | :--- | :--- | :--- |
| Formatting | `npm run format` & `npm run format:check` | Prettier code style check across `src/**/*.{ts,tsx,css}` and `tests/**/*.{ts,tsx}` — **Passed** | `0` formatting issues |
| Type Safety | `npm run typecheck` (`next typegen && tsc --noEmit`) | Route typegen + full strict TypeScript check — **Passed** | `0` errors |
| Linting | `npm run lint` (`eslint`) | Full repository ESLint & React Compiler check — **Passed** | `0` errors / warnings |
| Unit Tests | `npm run test` (`vitest run`) | **19 / 19 test files passed**, **82 / 82 unit tests passed** (incl. 4 Phase 27 suites) | `5.32s` |
| Production Build | `npm run build` (`next build`) | Next.js `16.5.0` (Turbopack), **65 / 65** routes compiled — **Passed** | Compile `4.9s`, TS `10.5s` |
| E2E & A11y | `npm run test:e2e` (`playwright test`) | **48 / 48 specs passed** across Chromium, `320px`–`1440px` responsive overflow & Axe WCAG 2.1 AA | `1.4m` |

## Phase 27 Test Coverage

### 1. `tests/unit/phase27-customer-tracking.test.ts` (4/4 tests passed)
- **Customer Ownership, Search & Filters**: Verified `queryCustomerEnquiries` filters by `q` (enquiry reference/build), `status`, `shopId`, `dateFilter`, returns only the authenticated customer's own enquiries (`2` for Customer A, excluding Customer B), populates `latestVisibleActivity` while suppressing private `SHOP_NOTE_*` and `SHOP_COMMUNICATION_LOGGED` events, blocks cross-customer detail reads (`404 NOT_FOUND`), and passes `findForbiddenCommercialKeys` (`[]`).
- **Customer Status Timeline**: Verified `buildCustomerTimelineMilestones` accurately maps `statusHistory` timestamps, distinguishes customer vs recorded shop updates (`isShopRecordedUpdate`), never implies WhatsApp delivery/read receipts, and handles `CANCELLED` paths without fabricating unreached steps.
- **Persistent Notifications & Dedupe**: Verified `ENQUIRY_CREATED` & shop lifecycle notification creation, duplicate suppression (`dedupeKey` returning `{ created: false, deduplicated: true }`), unread counting, `unreadOnly` filtering, `markCustomerNotificationRead`, `markAllCustomerNotificationsRead`, cross-customer notification isolation (`404 NOT_FOUND`), commercial privacy (`quotationRef` omitted), and client `dedupeNotifications` helper.
- **External Notification Channels**: Verified `getNotificationChannelStatus` and `defaultExternalNotificationProvider` truthfully report `IN_APP` active and Email/Push `{ sent: false }` when SMTP/Resend/VAPID env vars are absent.

### 2. `tests/e2e/phase27-customer-tracking.spec.ts` (2/2 specs passed)
- Verified `/my-enquiries`, `/my-enquiries/[id]`, and `/notifications` redirect unauthenticated visitors cleanly to `/login` (`307`).
- Verified `/api/v1/enquiries`, `/api/v1/enquiries/[id]`, `/api/v1/notifications`, `/api/v1/notifications/[id]/read`, and `/api/v1/notifications/read-all` deny anonymous requests cleanly and reject spoofed `status` payloads.
- Verified `/login`, `/shops`, and `/builder` (including `CustomerHeader` + `NotificationBell`) render with zero console errors, zero horizontal overflow across `320px`–`1440px` viewports, and zero severe/critical Axe WCAG 2.1 AA issues.
