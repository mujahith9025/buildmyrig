# BuildMyRig – Phase 25 Shop Enquiry Inbox & Detail Console

## 1. Enquiry Inbox (`/shop/enquiries`)

Implemented in [src/app/(shop)/shop/enquiries/page.tsx](file:///d:/My%20Project/BuildMyRig/src/app/%28shop%29/shop/enquiries/page.tsx) and [src/components/shop/shop-enquiry-inbox-client.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shop/shop-enquiry-inbox-client.tsx).

- **Card Content:** Unique `enquiryNo`, `StatusBadge` for enquiry status and compatibility result, customer name, customer location (when supplied), build name, PC purpose badge, creation date, component count, PSU tier (`W+`), follow-up due badge, and `"Open Enquiry & Inspect Build"` link.
- **Search, Filtering, Sorting & Pagination:**
  - Search (`q`): Matches `enquiry_no`, `customer_contact_snapshot.fullName`, or `build_name`.
  - Quick Status Strip + Bottom Sheet Filters: Status (`ALL` + all 8 pipeline statuses), PC Purpose (`PC_BUILD_PURPOSES`), Created Date (`TODAY`, `LAST_7_DAYS`, `LAST_30_DAYS`), Follow-Up Status (`DUE_OR_OVERDUE`, `SCHEDULED`, `NONE`), and Sort (`newest`, `oldest`, `recently_updated`), paginated via `page` & `pageSize` (up to `30`).

## 2. Shop Enquiry Detail & Communication View (`/shop/enquiries/[id]`)

Implemented in [src/app/(shop)/shop/enquiries/[id]/page.tsx](file:///d:/My%20Project/BuildMyRig/src/app/%28shop%29/shop/enquiries/%5Bid%5D/page.tsx) and [src/components/shop/shop-enquiry-detail-client.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shop/shop-enquiry-detail-client.tsx).

- **Enquiry & Status Lifecycle:** Displays reference code (`Copy Ref`), created/updated timestamps, estimated load & recommended PSU, and permission-gated status selector.
- **Customer Details & Requirements:** Displays customer name, location, authorized contact phone/email (masked cleanly for `STAFF`), and submitted usage/software/gaming/timeframe requirements.
- **Complete PC Configuration:** Frozen hardware list with collapsible technical specs (`buildComponentSpecSections`), quantities, stock availability snapshot, compatibility result, PSU tier, and missing spec warnings.
- **Communication & Internal Notes:** Provides `"Open Customer WhatsApp"` (with explicit manual-send/unverified-delivery notice), `"Call Customer"`, `"Mark Contact Attempt"`, Follow-up Date Scheduler, WhatsApp Initiation / Customer Self-Reported History, and Private Shop Notes (`enquiry_internal_notes`).
