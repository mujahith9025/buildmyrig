# Phase 10 – Admin Dashboard Overview, Enquiry Monitoring & Platform Settings

**Date:** 2026-12-11  
**Scope:** Task 2 (Dashboard Overview), Task 7 (Enquiry Monitoring), and Task 10 (Platform Settings — with zero secret exposure).

---

## 1. Admin Dashboard Overview (`/admin/dashboard`, `Task 2`)

### Layout Wireframe (`1280px` Desktop)
*(All counts marked `*` are `[Sample Wireframe Placeholders]` — production UI queries live PostgreSQL aggregations.)*
```text
+-----------------------------------------------------------------------------+
| [Sidebar 240px] | Platform Overview    [MFA Verified] [Notifications (3)]   |
|                 +-----------------------------------------------------------+
| - Overview      | KPI SUMMARY (Live DB Counts)                              |
| - Shops (5*)    | [Customers: 1,420*] [Approved Shops: 24*] [Pending: 5*]   |
| - Users         | [Active Shops: 22*] [Components: 840*]   [Enquiries: 310*]|
| - Categories    +-----------------------------------------------------------+
| - Components    | QUICK MANAGEMENT ACTIONS                                  |
| - Enquiries     | [Review 5 Pending Shops] [Invite Shop] [+ Add Component]  |
| - Analytics     +-----------------------------------------------------------+
| - Audit Logs    | ENQUIRY ACTIVITY (7d)     | RECENT PLATFORM EVENTS        |
| - Settings      | New: 18* | Active: 29*    | · Shop Approved (Apex PCs)    |
|                 | Stale (>24h NEW): 2*      | · Component Added (RTX 5070)  |
|                 | [Monitor Enquiries ->]    | · User Suspended (spam@...)   |
+-----------------+---------------------------+-------------------------------+
```

- **System Notifications Panel:** Highlights actionable governance alerts (Pending shop applications, stale unreviewed enquiries `> 24h`, pending shop component requests if `UD-02` enabled, failed login lockout spikes).

---

## 2. Platform-Wide Enquiry Monitoring (`/admin/enquiries`, `Task 7`)

- **Purpose:** Gives Super Admin oversight of marketplace health, shop responsiveness (SLA), and dispute evidence across all shops.
- **Filterable List / Table:**
  - Columns: `Enquiry ID` (`BMR-ENQ-...`, monospace), `Customer` (name + city), `Selected Shop`, `Build Summary` (`CPU + GPU + Rec. PSU W`), `Status` (`8` statuses), `Created Date`, `Age / SLA Flag` (highlights `NEW > 24h` without shop review).
  - Filters: `Shop`, `Status`, `Date Range`, `Compatibility Status`, `Search (ENQ ID / Customer / Shop)`.
- **Enquiry Detail Drawer:**
  - Displays Customer requirements (`customer_requirements`), immutable `enquiry_items` hardware list, Compatibility & PSU summary, WhatsApp Click-to-Chat link-open timestamp (`whatsapp_opened_at`), and full `enquiry_status_history`.
  - Respects privacy model: internal shop private purchase costs remain separated unless specifically authorized for compliance audit.

---

## 3. Platform Settings (`/admin/settings`, `Task 10`)

Organized into clean tabbed/accordion sections with **step-up confirmation** and **zero secret/API-key exposure**:

| Settings Section | Configurable Controls (Non-Secret) | Security & Privacy Rule |
| :--- | :--- | :--- |
| **1. Platform Profile** | Platform name (`BuildMyRig`), support email, official contact domain, footer legal copy metadata | Public metadata only |
| **2. Brand Settings** | Primary/Accent token preview, logo asset paths, favicon verification status | Enforces WCAG AA contrast presets |
| **3. General Settings** | Default PSU headroom multiplier (`1.25×` / `1.40×`), enquiry cooldown window (`24h`), daily enquiry cap (`UD-05`), partial vs full build rules (`UD-08`) | Stored in `platform_settings` (`audit_logs` recorded) |
| **4. Notification Settings** | Enable/disable automated Admin alerts for new Shop applications, email notification sender display name | No SMTP passwords shown in UI |
| **5. Authentication Settings** | Toggle Email OTP / Google OAuth / Phone OTP policy flags (matching `UD-06`) | OAuth Client Secrets managed strictly in Vercel/Supabase env |
| **6. Security Settings** | Enforce Admin MFA (`aal2` locked ON), session idle timeout policy, failed-login lockout thresholds | Cannot disable Super Admin MFA via web form |
| **7. Role Permissions** | Read/manage `role_permissions` matrix (`CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN`, optional sub-admin staff grants) | Step-up confirm + immutable `audit_logs` |
| **8. Integration Settings** | Read-only status badges (`Supabase: Connected`, `Sentry: Active`, `WhatsApp Click-to-Chat: Active`) + default WhatsApp message footer text | **NEVER displays API keys, tokens, DB URLs, or service role secrets** |
| **9. Maintenance Settings** | Maintenance Mode switch (`platform_settings.maintenance_mode`) + custom customer maintenance notice | Requires typed confirmation `"ENABLE MAINTENANCE"` |
