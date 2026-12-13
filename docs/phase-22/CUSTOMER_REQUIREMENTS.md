# BuildMyRig – Phase 22 Customer Requirements & Contact Autofill Specification

## 1. Requirements Data Model (`customer_requirements` JSONB)

Defined by `customerRequirementsSchema` in [src/lib/validation/build-summary.ts](file:///d:/My%20Project/BuildMyRig/src/lib/validation/build-summary.ts) and persisted on `public.pc_builds.customer_requirements` via [supabase/migrations/0009_phase22_build_preparation.sql](file:///d:/My%20Project/BuildMyRig/supabase/migrations/0009_phase22_build_preparation.sql).

| Field | Type & Validation | Required | Notes |
| --- | --- | --- | --- |
| `intendedUsage` | `string` (max 300 chars, stripped `<`/`>`) | Optional | Primary purpose summary |
| `gamingRequirements` | `string` (max 400 chars, sanitized) | Optional | Target titles & frame-rate goals |
| `preferredSoftware` | `string` (max 400 chars, sanitized) | Optional | Creative, engineering, or dev tools |
| `workloadRequirements` | `string` (max 400 chars, sanitized) | Optional | Compute, virtualization, rendering intensity |
| `targetPerformance` | `string` (max 300 chars, sanitized) | Optional | Noise, thermals, visual fidelity goals |
| `monitorPreferences` | `string` (max 240 chars, sanitized) | Optional | Display resolution & refresh targets |
| `specialRequirements` | `string` (max 400 chars, sanitized) | Optional | BIOS updates, RGB preferences, Wi-Fi needs |
| `additionalNotes` | `string` (max 600 chars, sanitized) | Optional | Assembly or fulfillment notes |
| `expectedPurchaseTimeframe` | Enum (`IMMEDIATE_THIS_WEEK`, `WITHIN_2_WEEKS`, `THIS_MONTH`, `1_TO_3_MONTHS`, `JUST_EXPLORING`) | Optional | Helps shops prioritize follow-up in Stage 5 |
| `contactOverride` | `{ fullName, phone, email, city?, pincode? }` | Optional | Stores confirmed contact overrides when edited on the summary |

## 2. Persistence Guarantees Across Edits

- Calling `PUT /api/v1/builder/builds/[id]/prepare` (`prepareSnapshot: false`) persists `customer_requirements` even if the configuration still has missing core categories, out-of-stock components, or compatibility conflicts.
- Returning to `/builder?buildId=[id]` to add, replace, or remove hardware updates `pc_builds` and `pc_build_items` without wiping `customer_requirements`.

## 3. Authenticated Profile Autofill & Privacy

- `getFinalBuildSummary()` invokes `getCustomerEnquiryAutofill(context.userId)` scoped strictly to the authenticated `CUSTOMER`.
- Prefills `fullName`, `phone` (E.164 validated via `phoneFieldSchema`), `email` (`emailFieldSchema`), `city`, and `pincode` automatically without re-prompting users for verified profile attributes.
- When profile contact details are missing or invalid, server-side validation raises `MISSING_CUSTOMER_CONTACT` and expands inline contact review inputs cleanly.
- Cross-customer queries are blocked by filtering `.eq("customer_id", context.userId)` and asserting `CUSTOMER` role access.
