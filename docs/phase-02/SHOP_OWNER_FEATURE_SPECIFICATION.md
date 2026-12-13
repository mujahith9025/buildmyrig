# Phase 02 – Shop Owner Feature Specification

**Audit Date:** 2026-12-11  
**Target Role:** `SHOP_OWNER`  
**Authorization Rule:** Shop Owners operate in a dedicated dashboard (`/shop/*`) and **must strictly only access records (`shop`, `inventory`, `enquiries`, `reports`) belonging to their own `shopId`**.

---

## 1. Onboarding, Approval & Shop Profile

### `SHOP-01`: Shop Owner Registration / Invitation Acceptance
- **Description:** Allows computer shop owners to onboard via self-registration or Super Admin invite link. *(Exact mix of open vs. invite-only flagged in Unresolved Decision `UD-03`.)*
- **User Role:** Prospective `SHOP_OWNER`.
- **Expected Behavior:** Submits owner account credentials (`name`, `email`, `phone`, `password`) and shop application (`shopName`, `businessType`, `gstOrRegistrationNo` [optional/required per region], `city`, `state`, `address`, `whatsappNumber`, `contactPhone`, `contactEmail`, `fulfillmentModes`, verification document upload). Account enters `PENDING_APPROVAL` state; Shop Owner can view application status screen but **cannot** access active catalogue/enquiry features until approved.
- **Data Requirements:** `users` (`role = 'SHOP_OWNER'`), `shops` (`approvalStatus = 'PENDING_APPROVAL'`, `ownerUserId`, `whatsappNumber`, `verificationDocs[]`).
- **Dependencies:** `ADM-02`, `ADM-03`, secure file upload.
- **Acceptance Criteria:**
  - Pending, rejected, or suspended shop owners are blocked by RBAC from publishing inventory, appearing in customer search, or querying enquiry endpoints (`403`).
- **Priority:** **P0**

### `SHOP-02`: Admin Approval State Handling & Suspension Lockout
- **Description:** Enforces Super Admin approval lifecycle inside the Shop Owner portal.
- **User Role:** `SHOP_OWNER`.
- **Expected Behavior:** Displays live status banner (`Pending Review`, `Approved`, `Rejected: <Reason>` with resubmit option, or `Suspended: <Reason>` locking mutations and hiding shop from customers while preserving read-only historical enquiries if configured).
- **Data Requirements:** `shops.approvalStatus`, `approvalReason`, `reviewedAt`, `reviewedByAdminId`.
- **Dependencies:** `ADM-03`, `ADM-04`.
- **Acceptance Criteria:**
  - State transitions by Super Admin take effect immediately on next API request / session check.
- **Priority:** **P0**

### `SHOP-03`: Shop Profile, Contact & WhatsApp Configuration
- **Description:** Lets approved Shop Owners maintain their public storefront profile and verified WhatsApp number.
- **User Role:** Approved `SHOP_OWNER`.
- **Expected Behavior:** Edit shop display name, description, logo, physical address, city/serviceable regions, pickup/delivery modes, operating hours, business phone, support email, and **WhatsApp Business/Click-to-Chat number** (validated in E.164 format, e.g., `+91XXXXXXXXXX`).
- **Data Requirements:** `shops` (`name`, `slug`, `logoUrl`, `address`, `city`, `state`, `serviceAreas[]`, `fulfillmentModes[]`, `businessHours`, `contactPhone`, `contactEmail`, `whatsappNumber`).
- **Dependencies:** `SHOP-01`, `SHOP-02`.
- **Acceptance Criteria:**
  - Invalid WhatsApp number formats are rejected with clear validation errors.
  - Updated WhatsApp number immediately reflects in newly generated customer Click-to-Chat links (`CUST-14`).
- **Priority:** **P0**

---

## 2. Shop-Specific Component Catalogue & Availability

### `SHOP-04`: Shop Component Availability Management
- **Description:** Enables Shop Owners to declare which master catalogue components their shop supplies and current stock status.
- **User Role:** Approved `SHOP_OWNER`.
- **Expected Behavior:** Searchable, category-filtered table/mobile card list of Super Admin's master catalogue (`ADM-06`). For each component, Shop Owner toggles `isEnabled` and `availabilityStatus` (`IN_STOCK`, `ON_ORDER`, `OUT_OF_STOCK`), plus optional lead time (e.g., `"Ships in 2 days"`) and bulk CSV/category toggle actions.
- **Data Requirements:** `shop_component_inventory` (`id`, `shopId`, `componentId`, `isEnabled`, `availabilityStatus`, `leadTimeNote`, `updatedAt`). Unique constraint `(shopId, componentId)`.
- **Dependencies:** `SHOP-02`, `ADM-06`.
- **Acceptance Criteria:**
  - Toggling a part `OUT_OF_STOCK` or disabling it immediately updates availability for customers selecting that shop (`CUST-06`).
  - Shop Owner A cannot view or modify Shop Owner B's inventory rows (`403` / RLS enforced).
- **Priority:** **P0**

### `SHOP-05`: Shop-Private Cost & Margin Workspace *(Pending Decision `UD-04`)*
- **Description:** Optional private inventory pricing/cost fields visible **strictly** to the owning Shop Owner (and never customers) to support shop business reports (`SHOP-12`).
- **User Role:** Approved `SHOP_OWNER`.
- **Expected Behavior:** Allows Shop Owner to store private `purchaseCost` and `targetMargin` / `internalSellingPrice` on their `shop_component_inventory` records for internal quoting reference and margin analytics. **Strictly omitted from all customer/public endpoints and Super Admin customer views.**
- **Data Requirements:** `shop_component_inventory` (`privatePurchaseCost`, `privateSellingPrice` — nullable, strictly tenant-scoped).
- **Dependencies:** `SHOP-04`, Commercial Privacy Rules (`SEC-01`).
- **Acceptance Criteria:**
  - Zero private price fields ever serialize in any non-`SHOP_OWNER` (or non-owning shop) API response.
- **Priority:** **P1** *(Subject to Unresolved Decision `UD-04`)*

### `SHOP-06`: Request New Component Addition *(Pending Decision `UD-02`)*
- **Description:** Lets Shop Owners submit missing hardware SKUs for Super Admin catalogue approval.
- **User Role:** Approved `SHOP_OWNER`.
- **Expected Behavior:** Form to propose component name, category, brand, model/SKU, and datasheet link (`status = 'PENDING_APPROVAL'`). Once Super Admin approves (`ADM-07`), it joins the master catalogue and becomes enabled for that shop.
- **Data Requirements:** `component_requests` (`id`, `requestedByShopId`, `categoryId`, `proposedSpecsJson`, `status`, `reviewedByAdminId`).
- **Dependencies:** `ADM-06`, `ADM-07`.
- **Acceptance Criteria:**
  - Unapproved shop requests never appear in customer PC builders.
- **Priority:** **P2** *(Subject to Unresolved Decision `UD-02`)*

---

## 3. Customer Enquiry Management & Follow-Up

### `SHOP-07`: Customer Enquiry Inbox
- **Description:** Central inbox displaying all customer enquiries submitted to the Shop Owner's shop.
- **User Role:** Approved `SHOP_OWNER`.
- **Expected Behavior:** Mobile-responsive list + desktop table filterable by status (`NEW`, `VIEWED`, `CONTACTED`, `IN_NEGOTIATION`, `WON`, `LOST`, `CLOSED`), date range, search by `ENQ-...` ID or customer name/phone, and follow-up due badge. New enquiries highlight unread state until opened.
- **Data Requirements:** `enquiries` scoped strictly by `WHERE shopId = auth.shopId`.
- **Dependencies:** `CUST-13`, `SHOP-02`.
- **Acceptance Criteria:**
  - Enforces strict tenant isolation: querying another shop's enquiry ID returns `403`/`404`.
  - Displays `ENQ-...` ID, customer name, city, part count, total wattage, submission time, and status.
- **Priority:** **P0**

### `SHOP-08`: Enquiry Detail, Customer Contact & Immutable Build Snapshot
- **Description:** Displays full customer contact details and exact historical PC configuration snapshot for quoting.
- **User Role:** Approved `SHOP_OWNER`.
- **Expected Behavior:** Shows customer name, phone (tap-to-call `tel:` & one-tap WhatsApp reply `wa.me/<customer_phone>`), email, city/address, customer remarks, compatibility status (`Compatible` / warnings acknowledged), calculated PSU telemetry (`Load W`, `Recommended PSU W`, `12V A`, EPS/16-pin flags), and the full **immutable component snapshot** (`category`, `brand`, `model`, `quantity`, `keySpecs`, and shop's private cost if `SHOP-05` enabled). Also displays `whatsappOpenedAt` indicator labeled accurately as *"Customer opened WhatsApp link"* (not *"Delivered"*).
- **Data Requirements:** `enquiries` + `enquiry_items` (immutable snapshot JSON/rows) + `customerContactSnapshot`.
- **Dependencies:** `SHOP-07`, `ENQ-01`.
- **Acceptance Criteria:**
  - All hardware specs match the exact moment of submission even if master specs changed later.
  - One-tap WhatsApp reply button opens WhatsApp to customer's phone number.
- **Priority:** **P0**

### `SHOP-09`: Enquiry Status Management
- **Description:** Lets Shop Owners progress enquiries through their sales pipeline.
- **User Role:** Approved `SHOP_OWNER`.
- **Expected Behavior:** Dropdown/action controls updating status (`NEW` → `VIEWED` → `CONTACTED` → `QUOTED_OFFLINE` → `WON` / `CONVERTED` → `CLOSED` / `CANCELLED`), recording timestamped status history. Maps internal pipeline statuses to clean customer-safe statuses on `CUST-15` (e.g., `QUOTED_OFFLINE` appears to customer as `In Progress`, hiding any internal quote numbers).
- **Data Requirements:** `enquiries.status`, `enquiry_status_history` (`enquiryId`, `fromStatus`, `toStatus`, `changedByUserId`, `createdAt`).
- **Dependencies:** `SHOP-07`.
- **Acceptance Criteria:**
  - Every status change is logged with user ID and timestamp.
  - Customer status view updates cleanly without exposing internal shop pricing or quote notes.
- **Priority:** **P0**

### `SHOP-10`: Internal Shop Notes & Follow-Up Tracking
- **Description:** Private workspace on each enquiry for Shop Owner call notes, internal offline quote references, and follow-up reminders.
- **User Role:** Approved `SHOP_OWNER`.
- **Expected Behavior:** Add/edit private timestamped notes (e.g., *"Called customer at 4pm, prefers 2TB SSD"*), set `nextFollowUpAt` reminder date/time, and view overdue follow-up badges in Inbox (`SHOP-07`). **Internal notes are strictly invisible to customers.**
- **Data Requirements:** `enquiry_internal_notes` (`id`, `enquiryId`, `shopId`, `authorUserId`, `noteText`, `nextFollowUpAt`, `createdAt`).
- **Dependencies:** `SHOP-08`.
- **Acceptance Criteria:**
  - Customer enquiry endpoints never query or return `enquiry_internal_notes`.
- **Priority:** **P1**

### `SHOP-11`: Customer History (Shop-Scoped)
- **Description:** Shows repeat enquiry history for a customer within that shop.
- **User Role:** Approved `SHOP_OWNER`.
- **Expected Behavior:** Clicking a customer name inside an enquiry shows all prior enquiries submitted by that customer **to this specific shop only** (never revealing enquiries the customer sent to competing shops).
- **Data Requirements:** `enquiries` filtered by `WHERE shopId = auth.shopId AND customerId = targetCustomerId`.
- **Dependencies:** `SHOP-07`.
- **Acceptance Criteria:**
  - Cross-shop customer activity is strictly hidden from competing Shop Owners.
- **Priority:** **P1**

---

## 4. Shop Business Reports

### `SHOP-12`: Shop Analytics & Business Reports
- **Description:** Gives Shop Owners operational insights into their enquiries, component demand, and conversion pipeline.
- **User Role:** Approved `SHOP_OWNER`.
- **Expected Behavior:** Dashboard cards and filterable date-range charts showing: total enquiries, enquiries by status (`New`, `Contacted`, `Won`, `Closed`), conversion rate (`Won / Total`), top requested CPUs/GPUs/categories at their shop, stock-out demand signals (parts customers tried to request when marked `OUT_OF_STOCK`), and private cost/margin summaries (only if `SHOP-05` enabled). Supports CSV export of shop-scoped enquiry metadata.
- **Data Requirements:** Aggregated SQL queries strictly scoped by `shopId = auth.shopId`.
- **Dependencies:** `SHOP-07`, `SHOP-09`.
- **Acceptance Criteria:**
  - Metrics match underlying shop enquiries accurately; zero cross-shop leakage; CSV export respects tenant boundary.
- **Priority:** **P1**
