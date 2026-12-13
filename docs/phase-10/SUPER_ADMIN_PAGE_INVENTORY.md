# Phase 10 – Super Admin Page Inventory

**Date:** 2026-12-11  
**Scope:** Complete inventory of every Super Admin route, covered tasks, primary UI modules, and security gates.

---

## 1. Super Admin Route & Screen Inventory

| # | Route | Task(s) | Purpose & Core Sections | Security & Governance Rules |
| :-: | :--- | :---: | :--- | :--- |
| 1 | `/admin/login` | Task 1 | Dedicated Admin login + mandatory TOTP MFA (`aal2`) + recovery | `noindex, nofollow`; rate-limited; zero public signup |
| 2 | `/admin/dashboard` | Task 2 | Platform KPI overview (Customers, Approved/Pending/Active Shops, Components, Enquiries), Enquiry activity, Recent events, Notifications, Quick actions | `SUPER_ADMIN` + `aal2`; sample wireframe counts labeled |
| 3 | `/admin/shops`, `/admin/shops/[id]` | Task 3 | All/Pending/Approved/Rejected/Suspended tabs, Invites modal, Owner details, Verification doc preview, Approve/Reject/Suspend/Reactivate + History | Mandatory reason on Reject/Suspend; writes `audit_logs` |
| 4 | `/admin/users` | Task 4 | Customers, Shop Owners & Admin lists; Search & Filters; User detail drawer; Activity; Suspend/Activate; Authorized Role change | Step-up confirm on role change; blocks suspending last Super Admin |
| 5 | `/admin/components` | Task 5 | Master Catalogue across all categories; Add/Edit/Archive; Specs & Compatibility fields; Image uploader; Pending component approval queue | Enforces mandatory category compatibility attrs; soft-archive preserves snapshots |
| 6 | `/admin/categories` | Task 6 | Category list; Add/Edit; Image/Icon; Description; `spec_schema` attribute configurator; Drag/Numeric display ordering; Active toggle | Soft-disable preserves historical builds/enquiries |
| 7 | `/admin/enquiries` | Task 7 | Platform-wide enquiry monitor: Enquiry ID, Customer, Shop, Build summary, 8-Status badge, Creation date, Detail drawer & Status history | Follows admin permission model; masks shop-private cost fields unless explicitly audited |
| 8 | `/admin/analytics` | Task 8 | Customer/Shop growth, Approval trends, Enquiry volume, Status distribution, Popular categories, Activity, Weekly/Monthly CSV reports | Real DB aggregations; zero invented live numbers |
| 9 | `/admin/audit-logs` | Task 9 | Immutable trail of Admin, Shop approval, User, Catalogue & Permission changes with Timestamp, Actor, and Before/After diff drawer | Strictly read-only (`no edit/delete`); hidden from Customers/Shops |
| 10 | `/admin/settings` | Task 10 | Platform profile, Brand, General (PSU headroom/cooldowns), Notifications, Auth, Security, Role permissions (`role_permissions`), Integration status, Maintenance mode | **Zero secrets or API keys displayed in UI**; step-up confirm + `audit_logs` |
