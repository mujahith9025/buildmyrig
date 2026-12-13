# Phase 09 – Shop Owner Dashboard & Profile Management UI/UX

**Date:** 2026-12-11  
**Scope:** Task 1 (Access States), Task 2 (Dashboard Overview), Task 3 (Shop Profile Management), and Task 10 (Shop Settings).

---

## 1. Shop Owner Access & Status Screens (`Task 1`)

- **Dedicated Login (`/shop/login`):** Clean header (`BuildMyRig Shop Partner Portal`), Email + Password (`16px` mobile inputs), Password recovery link, and `"New shop? Apply to join"` CTA (`/shop/apply`).
- **Invite / Registration (`/shop/apply`):**
  - If `?invite=<token>` present: validates token, pre-fills `intended_shop_name` & `target_email` (read-only), skips redundant fields.
  - Self-registration collects Owner Name, Email, Password, Shop Name, Business Registration/GST (optional/regional), Phone, E.164 WhatsApp (`+91` helper), City/Address, Fulfillment Modes (`Local Pickup`, `City Delivery`, `Pan-India Shipping`), and Verification Doc Upload (`PDF/JPG/PNG <= 10MB`).
- **Four Status Screens on `/shop/pending`:**
  1. **Pending Approval:** Amber status badge, submitted timestamp, checklist (`Account Created ✓` → `Shop Details Submitted ✓` → `Admin Review In Progress`), read-only summary, and Logout button.
  2. **Approved Transition Banner:** Green celebration card on first visit after Admin approval (`"Your shop is live on BuildMyRig!"`) with primary CTA `"Open Shop Dashboard"` + `"Configure Inventory"`.
  3. **Rejected Application:** Red alert card showing Super Admin's exact `rejection_reason` + `"Update & Resubmit Application"` CTA.
  4. **Suspended Account:** Red lock banner showing `suspension_reason` + `"Contact Platform Support"` (`mailto:`), blocking all inventory/enquiry mutations.

---

## 2. Main Dashboard Overview (`/shop/dashboard`, `Task 2`)

### Desktop & Mobile Hierarchy
```text
+---------------------------------------------------------------+
| Welcome back, Apex PC Systems         [● Approved & Visible]  |
| Last inventory sync: 2h ago            [+ Update Inventory]   |
+---------------------------------------------------------------+
| [ New: 4 ]   [ Pending: 7 ]   [ Active: 12 ]  [ Completed: 19]|
+---------------------------------------------------------------+
| QUICK ACTIONS                                                 |
| [View New Enquiries] [Manage Inventory] [Edit Profile] [Share]|
+---------------------------------------------------------------+
| RECENT CUSTOMER ACTIVITY & BUILDS      | INVENTORY OVERVIEW   |
| · BMR-ENQ-...4821 · Ryzen 7 9700X Rig  | Total Enabled: 312   |
|   Mujahith K. · 14m ago · [NEW]        | In Stock:      278   |
| · BMR-ENQ-...4810 · Creator i7 Rig     | On Order:       24   |
|   Priya S. · 3h ago · [CONTACTED]      | Out of Stock:   10   |
+---------------------------------------------------------------+
```
*(Note: Numeric counts in layout wireframes are illustrative placeholders; live UI computes strictly from `WHERE shop_id = authShopId`.)*

- **Notifications Sheet/Popover:** Lists unread `NEW` enquiries, follow-up due reminders (`next_follow_up_at <= NOW()`), and Admin approval/catalogue updates (`notifications` table).

---

## 3. Shop Profile Management (`/shop/profile`, `Task 3`)

- **Editable Fields:** Shop Name, Logo (`1:1` square uploader, `<= 2MB`), Banner (`16:6` wide uploader, `<= 2MB`), Business Description, Physical Address (`line1`, `city`, `state`, `pincode`), Service Areas tags, Fulfillment Modes checkboxes, Contact Phone, Contact Email, **WhatsApp Number** (live E.164 validation warning: *"Customers send builds directly to this WhatsApp number"*), and Weekly Operating Hours editor (`Mon–Sun` open/close/closed toggles).
- **Live Profile Preview Toggle (`"Preview Customer View"`):** Opens a responsive preview modal/drawer showing exactly how `/shops/[slug]` renders to Customers (with zero private shop fields).
- **Save States:** Unsaved-changes sticky bar (`"You have unsaved changes"` + `Discard` / `Save Changes`), button loading spinner, success toast, and inline validation errors.

---

## 4. Shop Settings (`/shop/settings`, `Task 10`)

- **Account Settings:** Owner name, email display, Password change form (`Current`, `New`, `Confirm`).
- **Shop Operational Settings:** Temporary `"Pause New Enquiries"` switch (sets `is_active = false` while keeping `approval_status = 'APPROVED'`), default WhatsApp greeting note.
- **Staff Access (`P2` Seam):** Displays current Shop Owner row (`OWNER`) and cleanly scopes future `shop_members` invites (`Manager` / `Staff`) behind an explicit `"Multi-Staff Access (Coming in Phase P2)"` or gated toggle.
- **Notification Preferences:** Toggle `In-App Alerts` and `Email Digest for New Enquiries`.
- **Logout:** Clears session cookies and redirects to `/shop/login`.
