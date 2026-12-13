# Phase 08 – Customer Account, Auth & Profile Autofill UI/UX

**Date:** 2026-12-11  
**Scope:** Task 10 (Customer Account & Auth Screens) & Task 11 (Auth/Session UI States).

---

## 1. Authentication Screens (`/login`, `/register`, `/forgot-password`)

All auth routes render in a clean centered mobile-first shell (`max-w-md mx-auto px-4 py-8`, no bottom dock distraction) with `16px` inputs and `48px` buttons:

1. **Login (`/login`):**
   - Header: BuildMyRig logo + `"Sign in to save builds & send shop enquiries"`.
   - Top Banner if redirected from expired session: `"Your session expired. Sign in to continue—your draft PC build is safe."` (`Session Expired` state).
   - **Continue with Google** (`48px` outline button) → `"or"` divider → `Email` (`inputMode="email"`, `autoComplete="email"`) + `Password` (`44×44px` Show/Hide toggle) → `"Forgot password?"` link → **`Sign In`** (`48px` primary button) → `"New to BuildMyRig? Create an account"`.
2. **Registration (`/register`):**
   - `Full Name`, `Email`, `Password` (live inline checklist: `8+ chars`, `upper/lower`, `number/symbol`), `Confirm Password`, explicit Terms & Privacy checkbox (`>= 44px` tap row), and **`Create Account`** CTA → Email Verification confirmation view with `60s` `"Resend verification email"` button.
3. **Forgot Password (`/forgot-password` → `/reset-password`):**
   - `Email` input → generic confirmation `"If an account exists for <email>, we sent a reset link."` → recovery form for new password.

---

## 2. Customer Account Hub (`/account`, `/account/addresses`, `/account/settings`)

### Mobile Wireframe (`/account`)
```text
+-----------------------------------------------+
| [<-] My Account                               |
+-----------------------------------------------+
| [Avatar]  Mujahith K.                         |
|           mujahith@example.com  [Verified]    |
+-----------------------------------------------+
| PROFILE & ENQUIRY AUTOFILL DETAILS            |
|  Full Name *     [ Mujahith K.              ] |
|  Phone Number *  [ +91 98765 43210          ] |
|  Default City *  [ Chennai                  ] |
|  State *         [ Tamil Nadu               ] |
|  Pincode         [ 600001                   ] |
|  [ Save Profile Details (48px Primary) ]      |
+-----------------------------------------------+
| QUICK LINKS                                   |
|  > Saved Addresses (2)          (/addresses)  |
|  > My Saved Builds (4)          (/my-builds)  |
|  > My Enquiries (3)             (/my-enquiries)|
|  > Account Settings & Security  (/settings)   |
+-----------------------------------------------+
| [ Sign Out (44px Outline) ]                   |
+-----------------------------------------------+
```

### Key Sub-Pages
- **Contact Details & Addresses (`/account/addresses`):** Add/edit/set-default/delete `customer_addresses` (`Label`, `Recipient Name`, `Phone`, `Line 1/2`, `City`, `State`, `Pincode`) used automatically in Enquiry autofill.
- **Account Settings (`/account/settings`):** Change password, view linked Google account, `"Sign out of all devices"` button, notification preferences, and `"Request Account Deactivation"` confirmation dialog.
- **Logout Action:** Accessible from `/account` and Account Drawer; clears session cookies and redirects safely to `/`.

---

## 3. Account & Auth UI States (`Task 11`)

- **Loading:** Form submit button shows `"Signing in..."` / `"Saving..."` + disabled state; profile page loads 4 input skeletons.
- **Error:** Inline Zod field errors on blur/submit (`"Enter a valid 10-digit mobile number"`); `429` rate limit shows countdown (`"Too many attempts. Try again in 45s"`).
- **Success:** `"Profile updated — your details will autofill on future enquiries."` Toast (`4s`).
- **Session Expired:** Preserves local build draft + `?prevRoute=` and prompts re-login cleanly.
- **Suspended Account:** Dedicated alert screen (`"Your account has been suspended. Please contact support."`).
