# Phase 27 – Customer Notification System

## Persistent Notification Storage

Customer notifications are stored in `public.notifications` (extended in `supabase/migrations/0014_phase27_customer_notifications.sql` with `dedupe_key`, `destination_url`, and `metadata`).

Each customer notification DTO (`CustomerNotificationDto`) contains:
- `id`: Notification UUID
- `customerId`: Customer profile UUID
- `enquiryId`: Linked enquiry UUID (`entity_type = 'enquiries'`)
- `notificationType`: Event identifier (`ENQUIRY_CREATED`, `ENQUIRY_CONTACTED`, `ENQUIRY_STATUS_CHANGED`, `ENQUIRY_QUOTATION_SHARED`, `ENQUIRY_CONFIRMED`, `ENQUIRY_COMPLETED`, `ENQUIRY_CANCELLED`)
- `title` & `message`: Customer-safe notification text (never exposes internal notes, `quotation_ref`, or pricing)
- `createdAt`: Creation timestamp
- `readAt` & `isRead`: Persistent read/unread state
- `destinationUrl`: Target link (e.g., `/my-enquiries/[id]`)

## Supported Events & Triggers

| Event | Trigger Location | Dedupe Key Format |
| :--- | :--- | :--- |
| `ENQUIRY_CREATED` | `createCustomerEnquiry` (`src/services/enquiry.service.ts`) | `enquiry:${enquiryId}:created` |
| `ENQUIRY_CONTACTED` | `performShopEnquiryAction` (`src/services/shop-enquiry.service.ts`) | `enquiry:${enquiryId}:status:CONTACTED:v${version}` |
| `ENQUIRY_STATUS_CHANGED` | `performShopEnquiryAction` (`UNDER_DISCUSSION` / Reopened) | `enquiry:${enquiryId}:status:${toStatus}:v${version}` |
| `ENQUIRY_QUOTATION_SHARED` | `performShopEnquiryAction` (`QUOTATION_SHARED`) | `enquiry:${enquiryId}:status:QUOTATION_SHARED:v${version}` |
| `ENQUIRY_CONFIRMED` | `performShopEnquiryAction` (`CONFIRMED`) | `enquiry:${enquiryId}:status:CONFIRMED:v${version}` |
| `ENQUIRY_COMPLETED` | `performShopEnquiryAction` (`COMPLETED`) | `enquiry:${enquiryId}:status:COMPLETED:v${version}` |
| `ENQUIRY_CANCELLED` | `performShopEnquiryAction` (`CANCELLED`) | `enquiry:${enquiryId}:status:CANCELLED:v${version}` |

## Notification Center & Header Bell

- **Header Bell (`NotificationBell`)**: Displayed in `CustomerHeader` with an unread counter badge and minimum 44x44px touch target linking to `/notifications`. Also accessible in the mobile navigation drawer.
- **Notification Center (`/notifications`)**: Supports All / Unread filter tabs, unread indicator dots, individual **Mark Read**, **Mark All Read**, direct **Open Enquiry** links, loading skeletons, retryable error banner, and empty states.
