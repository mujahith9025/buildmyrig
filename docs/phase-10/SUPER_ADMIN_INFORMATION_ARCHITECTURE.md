# Phase 10 – Super Admin Information Architecture & Authentication Design

**Document Version:** 1.0 (Phase 10 UI/UX Design Specification)  
**Date:** 2026-12-11  
**Target Role:** `SUPER_ADMIN` (`ACTIVE` + `TOTP` MFA `aal2` required)  
**Design Mode:** Structured, high-clarity platform governance console (`Brand Guidelines §2.3`) usable on desktop, tablet, and mobile.

---

## 1. Super Admin Sitemap & Navigation Tree

```mermaid
flowchart TD
    AdminLogin["/admin/login (Dedicated Login + TOTP MFA + Recovery)"] --> AuthGate{"Role = SUPER_ADMIN & aal2?"}
    AuthGate -->|"No"| Unauth["Unauthorized (403) / Redirect Away"]
    AuthGate -->|"Yes"| Dash["/admin/dashboard (KPI Overview, Events, Quick Actions)"]

    Dash --> Shops["/admin/shops (All, Pending, Approved, Rejected, Suspended + Invites)"]
    Shops --> ShopDetail["/admin/shops/[id] (Docs, Owner, Approve/Reject/Suspend, History)"]

    Dash --> Users["/admin/users (Customers, Shop Owners, Admins, Status, Roles)"]
    Dash --> CatMgr["/admin/categories (18+ Categories, Schemas, Order, Activation)"]
    Dash --> CompMgr["/admin/components (Master Catalogue, Specs, Images, Approvals)"]
    Dash --> EnqMon["/admin/enquiries (Platform-Wide Enquiry & SLA Monitoring)"]
    Dash --> Analytics["/admin/analytics (Growth, Volume, Category Demand, Reports)"]
    Dash --> Audit["/admin/audit-logs (Immutable Governance Trail)"]
    Dash --> Settings["/admin/settings (Profile, Auth/Security, Permissions, Maintenance)"]
```

---

## 2. Admin Authentication & Session Screens (`Task 1`)

1. **Dedicated Admin Login (`/admin/login`):**
   - `noindex, nofollow` metadata; clean centered Slate/Cobalt governance card (zero public registration links — `"Administrative access only. Contact platform owner for provisioning."`).
   - Step 1: `Email` + `Password` (`48px` primary button).
   - Step 2: Mandatory **6-digit TOTP Authenticator Code (`aal2`)** (`inputMode="numeric"`, `autoComplete="one-time-code"`).
2. **Admin Session State Indicator:**
   - Top bar displays `"Admin Session · MFA Verified"` green lock badge + remaining idle/session warning banner if refresh fails.
3. **Unauthorized Access Screen (`403`):**
   - Any non-`SUPER_ADMIN` navigating to `/admin/*` never receives admin HTML/data; renders generic safe `"Access Restricted"` state (or redirects safely to `/`) without leaking admin route structures.
4. **Session Expiration:**
   - Expired session clears cookies and routes to `/admin/login?reason=session_expired` with clear `"Your admin session expired for security. Please sign in again."` banner.
5. **Account Security & Password Recovery:**
   - `/admin/settings#security` lets the Super Admin inspect active sessions, rotate TOTP authenticators, view backup recovery status, and update password.
   - `/admin/forgot-password` triggers email reset link, **but still enforces TOTP MFA (`aal2`) on next login** (password reset alone never bypasses MFA).
