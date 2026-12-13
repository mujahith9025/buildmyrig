# Phase 27 – API Documentation

## Customer Enquiries API

### `GET /api/v1/enquiries`
- **Auth**: `requireRole(["CUSTOMER"])`
- **Query Params** (`customerEnquiryFilterSchema`):
  - `q` (optional search string matching `enquiryNo`, `buildName`, `shop.name`)
  - `status` (`ALL` or `EnquiryStatus`)
  - `shopId` (`ALL` or shop UUID)
  - `dateFilter` (`ALL` | `TODAY` | `LAST_7_DAYS` | `LAST_30_DAYS`)
  - `sort` (`newest` | `recently_updated` | `oldest`)
  - `page`, `pageSize` (max 30)
- **Response**: `{ enquiries, items, shops, pagination }` (all verified via `assertCustomerPricePrivacy`).

### `GET /api/v1/enquiries/[id]`
- **Auth**: `requireRole(["CUSTOMER"])`, scoped strictly to `eq("customer_id", context.userId)`.
- **Response**: `CustomerEnquiryDetailDto` containing frozen snapshot, expandable specs metadata, `statusHistory`, and privacy-filtered `activities`.

## Customer Notifications API

### `GET /api/v1/notifications`
- **Auth**: `requireRole(["CUSTOMER"])`
- **Query Params**: `unreadOnly=true|false`, `limit` (1–100, default 30)
- **Response**: `{ items: CustomerNotificationDto[], unreadCount: number, totalCount: number, channels: NotificationChannelStatus }`

### `POST /api/v1/notifications/[id]/read` (also supports `PATCH`)
- **Security**: `assertSameOrigin`, `requireRole(["CUSTOMER"])`, rate-limit (`120 / 60s`), strict `.eq("user_id", context.userId)` check (`404 NOT_FOUND` on foreign notification IDs).
- **Response**: `{ notification: CustomerNotificationDto }`

### `POST /api/v1/notifications/read-all`
- **Security**: `assertSameOrigin`, `requireRole(["CUSTOMER"])`, rate-limit (`30 / 60s`).
- **Response**: `{ markedCount: number }`
