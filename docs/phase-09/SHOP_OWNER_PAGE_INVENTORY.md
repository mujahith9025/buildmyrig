# Phase 09 – Shop Owner Page Inventory & States Matrix

**Date:** 2026-12-11  
**Scope:** Complete inventory of every Shop Owner onboarding, status, operational, analytical, and settings screen.

---

## 1. Shop Owner Route & Screen Inventory

| # | Route | Access Gate | Purpose & Key Sections | Core UI Components |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `/shop/login` | `ANON` (`SHOP_OWNER`) | Dedicated Shop Owner sign-in (`Email + Password` + recovery link + `"Apply as a Shop"` link) | Centered Auth Card (`16px` inputs, `48px` CTA), Error Banner |
| 2 | `/shop/apply` | `ANON` / Authenticated non-admin | Invite token redemption (`?invite=`) OR shop registration request + business/WhatsApp/docs submission | Multi-step Onboarding Form, Document Upload (`<=10MB`), E.164 WhatsApp Validator |
| 3 | `/shop/pending` | `SHOP_OWNER` (Unapproved / Suspended) | Displays `Pending Approval`, `Approved` transition banner, `Rejected` (with reason + Resubmit CTA), or `Suspended` (with reason + support CTA) | Status Banner Card, Checklist Timeline, Resubmit Form Drawer, Sign Out |
| 4 | `/shop/dashboard` | `SHOP_OWNER` + `APPROVED` | Operational overview: Welcome + Shop Status, Enquiry KPIs (`New`, `Pending`, `Active`, `Completed`), Recent Activity, Recent Builds, Inventory summary, Quick Actions, Notifications | `2×2` / `4`-col KPI Strip, Activity Feed, Quick Action Grid, Notification Sheet |
| 5 | `/shop/profile` | `SHOP_OWNER` + `APPROVED` | Manage Shop Name, Logo, Banner, Bio, Address, Phone, WhatsApp (`E.164`), Operating Hours, Contact Info + **Live Customer Profile Preview** | Upload Dropzones, Hours Editor, Preview Modal/Tab, Dirty-Save Bar |
| 6 | `/shop/inventory` | `SHOP_OWNER` + `APPROVED` | Master Catalogue browser joined with Shop Stock (`In Stock`, `On Order`, `Out of Stock`, `Enabled` toggle, Shop Notes, Component Approval Status, optional Private Cost `UD-04`) | Category Filter Pills, Search, Availability Switch, Component Spec Drawer |
| 7 | `/shop/enquiries` | `SHOP_OWNER` + `APPROVED` | Shop-scoped Enquiry Inbox (`8` statuses filter, search by `ENQ` ID / customer, unread badge, follow-up due badge) | Status Tab Strip, Mobile Enquiry Cards / Desktop Table, Bulk/Quick Filters |
| 8 | `/shop/enquiries/[id]` | `SHOP_OWNER` + `APPROVED` | Full Enquiry Detail: Customer contact, immutable component snapshot, compatibility & PSU summary, requirements, **8-Status Switcher**, Timeline, Internal Notes, Follow-up picker, **WhatsApp Reply CTA** | Customer Card (`tel:` / `wa.me`), Snapshot Table/Cards, Status Dropdown, Timeline, Private Notes Panel |
| 9 | `/shop/customers` | `SHOP_OWNER` + `APPROVED` | Authorized shop customer directory (only customers who submitted enquiries to `ownShop.id`) | Searchable Customer Cards / Table, Enquiry Count & Last Contacted metadata |
| 10 | `/shop/customers/[id]` | `SHOP_OWNER` + `APPROVED` | Shop-scoped Customer Detail: Contact info, previous enquiries **to this shop only**, submitted configurations, activity timeline, internal shop notes | Contact Card, Enquiry History List, Notes Editor |
| 11 | `/shop/reports` | `SHOP_OWNER` + `APPROVED` | Shop Analytics: Enquiry totals, 8-status distribution, customer activity, popular categories, inventory health, monthly enquiry trends + CSV export | Date Range Picker, KPI Cards, Bar/Donut Charts (`Recharts`), Empty/Sample Labelled Previews |
| 12 | `/shop/settings` | `SHOP_OWNER` (All statuses for logout/password) | Account settings, Shop operational toggles, Staff Access (`P2` `shop_members` view), Notification preferences, Password change, Logout | Settings Sections, Notification Switches, Password Form, Sign Out Button |
