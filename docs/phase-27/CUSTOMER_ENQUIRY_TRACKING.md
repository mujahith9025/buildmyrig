# Phase 27 – Customer Enquiry Tracking

## Overview

Customers have a dedicated authenticated tracking workflow connecting the submitted hardware snapshot (Phases 22–24) and shop-managed lifecycle updates (Phase 26) through:

- **My Enquiries (`src/app/(customer)/my-enquiries/page.tsx` & `src/components/customer/my-enquiries-client.tsx`)**
- **Enquiry Detail & Progress Tracker (`src/app/(customer)/my-enquiries/[id]/page.tsx` & `src/components/customer/enquiry-detail-client.tsx`)**
- **Notification Center (`src/app/(customer)/notifications/page.tsx`)**

## My Enquiries Features

Each enquiry card displays:
- Unique reference code (`enquiryNo`)
- Configuration build name (`buildName`)
- Selected shop (`shop.name`, city, state)
- Submission date (`submittedAt` / `createdAt`) and Last updated timestamp (`updatedAt`)
- Current `StatusBadge` + compatibility badge
- Latest customer-visible activity (`latestVisibleActivity`, filtered via `CUSTOMER_HIDDEN_ACTIVITY_TYPES`)
- Link to **View Enquiry & Track Progress** (`/my-enquiries/[id]`)

Server-backed filters in `queryCustomerEnquiries`:
- Search (`q`): matches `enquiryNo`, `buildName`, or `shop.name`
- Status filter (`status`): `ALL` or any of the 8 `EnquiryStatus` values
- Selected Shop filter (`shopId`): dynamically scoped to shops the customer has submitted enquiries to
- Date Range (`dateFilter`): `ALL`, `TODAY`, `LAST_7_DAYS`, `LAST_30_DAYS`
- Sort (`sort`): `newest`, `recently_updated`, `oldest`
- Pagination (`page`, `pageSize`)

## Enquiry Detail & Customer Actions

Customers can:
1. View Enquiry Details (`enquiryNo`, created date, last updated date, shop summary, system wattage & recommended PSU).
2. Track progress via the vertical mobile-first `CustomerStatusTimeline`.
3. Inspect the frozen PC configuration snapshot with expandable technical specifications per component (`buildComponentSpecSections`).
4. Review submitted requirements and contact snapshot.
5. Reopen WhatsApp Click-to-Chat with saved context (`WhatsAppHandoffPanel`) without implying delivery/read receipts.
6. Return to the original saved build (`/my-builds/[buildId]`) or view the selected shop's public profile (`/shops/[slug]`).
7. Customers **cannot** directly mutate shop-managed enquiry statuses (`CUSTOMER` cannot access `/api/v1/shop/enquiries/*`, and `POST /api/v1/enquiries` rejects client-supplied `status`).
