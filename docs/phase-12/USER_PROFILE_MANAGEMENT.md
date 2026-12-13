# Phase 12 – User Profile Management & Customer Autofill

## 1. Profile Schema & Data Model (`supabase/migrations/0002_phase12_auth_profiles_rls.sql`)

- **`public.profiles`:** `id` (`auth.users` FK), `role` (`CUSTOMER | SHOP_OWNER | SUPER_ADMIN`), `account_status` (`ACTIVE | PENDING_VERIFICATION | SUSPENDED | DEACTIVATED`), `full_name`, `email`, `phone`, `phone_verified_at`, `email_verified_at`, `default_city`, `default_state`, `default_pincode`, `avatar_path`, `accepted_terms_at`, `created_at`, `updated_at`.
- **`public.customer_addresses`:** Saved delivery/pickup addresses (`id`, `customer_id`, `label`, `recipient_name`, `phone`, `line1`, `line2`, `city`, `state`, `pincode`, `is_default`, `deleted_at`, timestamps) isolated via `customer_id = auth.uid()` RLS.

---

## 2. Profile & Settings Interfaces

- **Customer Profile (`/account`, `src/components/customer/profile-manager.tsx`):**
  - Displays read-only server-governed identity metadata (`User ID`, `Email`, `Email Verified` badge, `Account Status`, `Role`, timestamps).
  - Edits `fullName`, `phone`, `defaultCity`, `defaultState`, `defaultPincode` via `PATCH /api/v1/profile`.
  - Adds and soft-deletes saved addresses via `/api/v1/profile/addresses` and `/api/v1/profile/addresses/[id]`.
- **Account Settings (`/account/settings`, `src/components/customer/account-settings-form.tsx`):**
  - Change password via `POST /api/v1/auth/change-password` (re-verifies `currentPassword` and revokes other sessions).
  - Sign out current browser or all devices (`POST /api/v1/auth/logout` with `scope: "local" | "global"`).
  - Deactivate account cleanly via `POST /api/v1/profile/deactivate` (requires exact email confirmation and audits the action).

---

## 3. Customer Profile Autofill (`Task 6`)

- **Backend Endpoint & Service:** `GET /api/v1/profile/autofill` -> `getCustomerEnquiryAutofill(context.userId)` in `src/services/profile.service.ts`.
  - Strictly scoped to `auth.uid()` (`context.userId`).
  - Returns `CustomerEnquiryAutofillDto` (`fullName`, `email`, `phone`, `city`, `state`, `pincode`, `emailVerified`, `defaultAddress`, `savedAddresses`) verified through `assertCustomerPricePrivacy()`.
  - Zero access exposed to unrelated customers or unrelated shops.
- **UI Component (`src/components/customer/enquiry-autofill-panel.tsx`):**
  - Embedded cleanly on `/builder` and `/my-enquiries` via server-verified `initialAutofill` lookup so guest visits produce zero `401`/`503` network noise, while signed-in customers immediately see editable pre-populated contact fields before submitting enquiries.
