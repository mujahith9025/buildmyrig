# Phase 08 – Customer Page Inventory & UI States Matrix

**Date:** 2026-12-11  
**Scope:** Complete inventory of every public & authenticated Customer screen, primary sections, `shadcn/ui` primitives, and Task 11 state coverage.

---

## 1. Complete Customer Route & Screen Inventory

| # | Route | Access | Primary Purpose | Core Components (`shadcn/ui` + Custom) | States Covered (`Task 11`) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `/` | Public | Platform value proposition, Shop/Builder entry, popular categories, featured shops, How It Works, build types, compatibility/PSU education, footer | Sticky Top Bar, Search Sheet, Hero Band, Category Strip, Shop Cards, Accordion/Steps, Footer | Loading, Empty (no featured shops), Offline |
| 2 | `/shops` | Public | Browse, search & filter approved shops; set active shop | Search Input, City/Fulfillment Filter Sheet, `ShopCard` grid, Pagination | Loading, Empty, No Search Results, Error, Offline |
| 3 | `/shops/[slug]` | Public | Full shop profile, location, hours, WhatsApp contact, 18-category stock overview, `"Select This Shop"` | Shop Hero Header, Info Cards, Category Availability Pills, Sticky `"Build with This Shop"` CTA | Loading, 404/Unavailable (if suspended), Error |
| 4 | `/components` | Public | Overview of all 18 component categories + global spec search | Category Grid (`18` tiles), Global Search Bar, Active Shop Switcher Banner | Loading, No Search Results |
| 5 | `/components/category/[slug]` | Public | Consistent listing page for any of the `18` categories (CPU..Accessories) | Search Bar, Mobile Filter Bottom Sheet / Desktop Sidebar, Spec Sort Menu, `ComponentCard` list, Pagination | Loading, No Search Results, No Available Components at Shop, Error |
| 6 | `/components/[slug]` | Public | Component Detail Page: large image gallery, specs, build compatibility, shop stock, `"Select / Replace"` | Image Carousel + Zoom Modal, Spec Table, Compatibility Callout, Sticky `"Select for Build"` Bar | Loading, 404, Offline |
| 7 | `/builder` | Public / Customer *(per `UD-01`)* | Main Slot-Based Custom PC Builder (core 8 + optional 10 slots), live Compatibility & PSU telemetry | Shop Selector Pill, Purpose Chips, Progress Bar, Slot Cards, Part Picker Bottom Sheet, Compatibility Drawer, Sticky Action Bar | Loading, Empty Slots, Incompatible/Needs Review/Incomplete Specs, No Available Parts, Offline Draft Preserved |
| 8 | `/builder/review` | Customer | Pre-save & pre-enquiry summary of build, compatibility confirmation, and PSU metrics | Build Summary Card List, Compatibility Status Banner, PSU Telemetry Card, `"Save Build"` / `"Proceed to Enquiry"` | Loading, Compatibility Blocked, Session Expired |
| 9 | `/my-builds` | Customer | Saved builds list, build comparison launcher, duplicate & delete actions | `SavedBuildCard` list, `"Compare 2 Builds"` toggle, Delete Confirmation Dialog, Empty State | Loading, Empty, Error, Session Expired |
| 10 | `/my-builds/[id]` | Customer | Build detail view, edit launcher, duplicate, compatibility re-check against shop | Component Breakdown Cards, Compatibility & PSU Report, Edit/Duplicate/Delete Actions | Loading, 404, Shop Unavailable Warning, Error |
| 11 | `/my-builds/compare` | Customer | Side-by-side technical spec & wattage comparison of `2` saved builds (**zero prices**) | Dual Build Selector, Diff Spec Table (mobile stacked diff / desktop 2-col), Highlighted Differences toggle | Loading, Empty (`< 2` builds), Error |
| 12 | `/builder/enquire` *(or Step Sheet)* | Customer | Final Enquiry Review & Submit with Profile Autofill + Remarks | Autofilled Contact Form, Shop Card, Immutable Preview, `"Submit Enquiry"` | Loading, Validation Error, Cooldown (`429`), Shop Suspended (`409`), Session Expired |
| 13 | `/my-enquiries` | Customer | Enquiry history list with `ENQ-...` IDs, shop names, customer-safe status badges | `EnquiryHistoryCard` list, Status Filter Pills, Search by `ENQ` ID | Loading, Empty, No Results, Error, Session Expired |
| 14 | `/my-enquiries/[id]` | Customer | Enquiry Confirmation & Detail: `ENQ-...` ID, historical component snapshot, WhatsApp Click-to-Chat card | Confirmation Banner, `"Open WhatsApp to Send"` CTA + `"Copy Message"`, Honest Delivery Notice, Immutable Snapshot Cards | Loading, Success, Offline, 404, Session Expired |
| 15 | `/account`, `/account/addresses`, `/account/settings` | Customer | Profile completion/editing (autofill source), address book, password/session management, logout | Profile Form, Address Cards, Session List, Logout & Deactivation Confirmations | Loading, Validation Error, Success Toast, Session Expired |
| 16 | `/login`, `/register`, `/forgot-password` | Guest (`ANON`) | Customer registration, Google OAuth, Email/Password login, recovery | Auth Card, Google OAuth Button, Formik/RHF Inputs (`16px`), Inline Errors | Loading, Validation Error, Rate Limited (`429`), Suspended (`403`) |
| 17 | `/privacy`, `/terms`, `/disclaimer` | Public | Complete legal & marketplace enquiry terms inside `<main>` | Readable `65ch` prose layout | Loading, Error |
