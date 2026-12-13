# BuildMyRig – Phase 25 Shop Owner Dashboard

## 1. Real-Time Shop-Scoped Pipeline Metrics

Implemented in [src/app/(shop)/shop/dashboard/page.tsx](file:///d:/My%20Project/BuildMyRig/src/app/%28shop%29/shop/dashboard/page.tsx), [src/components/shop/shop-dashboard-client.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shop/shop-dashboard-client.tsx), and [src/services/shop-enquiry.service.ts](file:///d:/My%20Project/BuildMyRig/src/services/shop-enquiry.service.ts).

`getShopEnquiryDashboardMetrics(context)` computes live counters strictly filtered by `shop_id = scoped.shopId` and `deleted_at IS NULL` (never hardcoded sample numbers):
- **Total Enquiries** (`/shop/enquiries`)
- **New** (`/shop/enquiries?status=NEW`)
- **WhatsApp Initiated** (`/shop/enquiries?status=WHATSAPP_INITIATED`)
- **Contacted** (`/shop/enquiries?status=CONTACTED`)
- **Under Discussion** (`/shop/enquiries?status=UNDER_DISCUSSION`)
- **Quotation Shared** (`/shop/enquiries?status=QUOTATION_SHARED`)
- **Confirmed** (`/shop/enquiries?status=CONFIRMED`)
- **Completed** (`/shop/enquiries?status=COMPLETED`)
- **Cancelled** (`/shop/enquiries?status=CANCELLED`)
- **Pending Follow-Ups** (`/shop/enquiries?followUpFilter=DUE_OR_OVERDUE` — active non-terminal enquiries whose `next_follow_up_at` is scheduled on or before end of today)

All metrics link directly into the filtered Shop Enquiry Inbox alongside existing storefront completion, team member count, and inventory dashboards.
