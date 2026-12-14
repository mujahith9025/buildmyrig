# Super Admin Portal Reconstruction & Governance Cohesiveness

## Navigation Chrome & Identity
- **`src/components/admin/admin-sidebar.tsx` & `admin-header.tsx`:** Replaced `bg-info-bg` navigation active states with `border-primary/25 bg-primary/10 font-semibold text-primary`, integrated the updated theme-adaptive `BrandMark` (`Super Admin`), and applied `backdrop-blur-md` header chrome.

## Governance Dashboards & Review Surfaces (`Operate` Standards)
- **`src/components/admin/admin-overview-client.tsx`:** Added `border-b border-border pb-5` header separation, upgraded platform KPI metric cards to `rounded-2xl` with tabular figures and `hover:border-primary/40` feedback, and added explicit `focus-visible:ring-2 focus-visible:ring-ring` styling to governance links.
- **`src/components/admin/admin-shops-client.tsx`:** Styled approval status tabs as clean `rounded-full` pills (`ALL`, `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `SUSPENDED`) and upgraded shop review cards to `rounded-2xl` surface containers.
- Zero decorative entrance animations or card gimmicks were added to admin operational queues, preserving high-speed scannability.
