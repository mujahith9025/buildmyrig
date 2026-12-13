# Phase 26 – Notification Event Specification

## Hook Architecture

`performShopEnquiryAction` (`src/services/shop-enquiry.service.ts`) resolves customer-facing notification payloads via `resolveCustomerNotificationForStatus` (`src/lib/enquiry/status-transitions.ts`) and dispatches non-blocking `IN_APP` notifications via `dispatchNotification` (`src/services/notification.service.ts`).

Notification failures are caught cleanly so transient notification table or RPC errors never block or roll back an authorized transactional status transition.

## Status-to-Notification Event Mapping

| Target Status / Event | Notification `event_type` | Customer Title & Content Policy |
| :--- | :--- | :--- |
| `CONTACTED` | `ENQUIRY_CONTACTED` | `<Shop> Marked <EnquiryNo> Contacted` — safe summary using build name and shop name only. |
| `UNDER_DISCUSSION` (normal) | `ENQUIRY_STATUS_CHANGED` | `Enquiry <EnquiryNo> Under Discussion` — safe summary without shop internal notes. |
| `UNDER_DISCUSSION` (reopened from `CANCELLED`) | `ENQUIRY_STATUS_CHANGED` | `Enquiry <EnquiryNo> Reopened` — indicates discussion resumed. |
| `QUOTATION_SHARED` | `ENQUIRY_QUOTATION_SHARED` | `Quotation Status Updated for <EnquiryNo>` — omits `quotation_ref` and monetary pricing. |
| `CONFIRMED` | `ENQUIRY_CONFIRMED` | `Enquiry <EnquiryNo> Confirmed` — confirms build status with the shop. |
| `COMPLETED` | `ENQUIRY_COMPLETED` | `Enquiry <EnquiryNo> Completed` — confirms fulfillment completion. |
| `CANCELLED` | `ENQUIRY_CANCELLED` | `Enquiry <EnquiryNo> Cancelled` — indicates cancellation at the shop. |

Internal actions (`ADD_NOTE`, `EDIT_NOTE`, `DELETE_NOTE`, `LOG_COMMUNICATION`, `SCHEDULE_FOLLOW_UP`, `REVALIDATE_AVAILABILITY`) emit **zero** customer notifications.
