# Customer Build Management Guide (Phase 20)

## 1. My Builds Dashboard (`/my-builds`)

Implemented in `src/app/(customer)/my-builds/page.tsx` and `src/components/customer/saved-builds-client.tsx` (protected by `requirePageAccess(["CUSTOMER"], { loginPath: "/login" })`):
- **Responsive Build Cards**: Single-column layout on mobile (`320px–430px`), two columns on tablet/desktop (`md:grid-cols-2`), with **zero component prices or build totals**.
- **Displayed Card Metadata**: Build name, version (`v1`, `v2`, ...), selected shop badge, purpose badge, computed `workflowStatus` badge, total component count + core progress (`completedCoreSteps/6`), recommended PSU tier (`W+`), created/updated dates, and last saved status (`DRAFT` / `SAVED`).
- **Build Actions (`min-h-11` touch targets)**:
  - **Open / Edit** (`/builder?buildId=<id>`): Reopens the configuration non-destructively in `PcBuilderWorkspace`.
  - **View Details** (`/my-builds/<id>`): Shows full saved component snapshots alongside live shop stock revalidation (`masterUpdatedSinceSnapshot` flag if master catalogue changed).
  - **Duplicate**: Creates an independent copy (`Copy of [Original Name]` with automatic collision numbering) preserving shop, purpose, quantities, and snapshots.
  - **Rename**: Accessible Dialog validating 2–140 character names and disambiguating colliding names cleanly.
  - **Delete**: Accessible Confirmation Dialog archiving the build (`deleted_at` + `build_status = 'ARCHIVED'`) while keeping audit logs and enquiry snapshots intact.

## 2. Customer-Facing Build Statuses (`resolveBuildWorkflowStatus`)

Evaluated strictly from live hardware compatibility and shop availability checks in `src/lib/builder/selection-rules.ts` (never forced to ready simply upon saving):
- `DRAFT`: 0 components selected / unsaved configuration.
- `INCOMPLETE`: Fewer than all 6 core slots (`Processor`, `Motherboard`, `RAM`, `SSD` or `HDD`, `Power Supply`, `Cabinet`) selected.
- `NEEDS_COMPATIBILITY_REVIEW` (`Ready for Compatibility Review`): Core complete, with advisories (e.g., PSU below `+25%` headroom, no GPU/iGPU check) or missing compatibility specs.
- `INCOMPATIBLE` (`Compatibility Issues Found`): Blocking socket/RAM/clearance/PSU load conflict OR one or more saved items currently unavailable/out-of-stock at the shop.
- `READY_FOR_ENQUIRY` (`Ready for Enquiry`): All 6 core slots valid, zero blocking/warning/spec-gap issues, and every selected item verified `AVAILABLE` or `LIMITED` at the selected shop.
