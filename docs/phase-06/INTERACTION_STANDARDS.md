# Phase 06 – BuildMyRig Interaction & Motion Standards

**Date:** 2026-12-11  
**Mobile Performance Rule:** Avoid heavy scroll-scrubbing libraries (`GSAP ScrollTrigger`), WebGL backgrounds, or layout-thrashing animations on P0 mobile interfaces. All transitions use GPU-composited properties (`transform`, `opacity`) under `<= 250ms` and strictly honor `prefers-reduced-motion: reduce`.

---

## 1. Interaction Behaviors (`Task 7`)

| Interaction Area | Standard Behavior & Timing | Reduced-Motion Behavior |
| :--- | :--- | :--- |
| **Button Interactions** | `transition-colors duration-150`; press `active:scale-[0.98]`; async actions immediately lock (`disabled`, `aria-busy="true"`) with inline `16px` spinner to prevent double-submit (`submit_enquiry` idempotency). | Instant state change (`duration-0`), no scale transform. |
| **Card Interactions** | Clickable cards (Shop cards, Saved Build cards) use `transition-[border-color,box-shadow] duration-150` on `(hover: hover)` devices only (`no sticky mobile hover`). Component selection cards trigger instant bottom-sheet close or inline selection check. | Instant border change. |
| **Component Selection States** | Selecting a part inside the Mobile Bottom Sheet marks it with a `2px` Primary border + checkmark, smoothly closes the sheet (`200ms`), and updates the Sticky Compatibility/Wattage Bar immediately (`< 50ms` client recalc). Replacing or removing a part updates slot state in-place without scrolling the page back to top. | Sheet closes without slide animation; instant DOM update. |
| **Navigation Transitions** | Mobile Bottom Dock highlights active route immediately on tap (`optimistic active state`) while Next.js streaming renders `<Suspense>` skeletons; Tablet/Mobile Side Drawer slides `220ms cubic-bezier(0.22, 1, 0.36, 1)`. | Instant panel show/hide. |
| **Modal & Bottom-Sheet Behavior** | Radix Dialog/Vaul Drawer traps focus, locks background body scroll, dismisses on `Escape` or scrim tap (except destructive/unsaved confirmations requiring explicit button click), and returns focus to trigger element on close. | Instant mount/unmount fade (`0ms`). |
| **Loading Transitions** | Skeleton placeholders preserve exact slot heights (`CLS <= 0.05`); slow server calls (`> 300ms`) show spinner/skeleton; fast `< 150ms` local filters render instantaneously with zero artificial delay. | Static `--color-surface-elevated` blocks without pulse animation. |
| **Form Validation Feedback** | Validate on **blur** first, then live re-validate on **change** once touched (preventing premature red errors while typing). Invalid fields show `--color-error-fg` border + `AlertCircle` icon + plain-English fix message linked via `aria-describedby`. | No horizontal shake animation; static border + clear error text. |
| **Success Feedback** | Non-blocking Toast (`4s`, `aria-live="polite"`) for quick actions (`"Build saved"`, `"Stock updated"`); dedicated Confirmation Screen with Enquiry ID & WhatsApp Click-to-Chat card for high-stakes actions (`ENQ-01`). | Instant toast appearance. |
| **Error Feedback** | Blocking API errors render dismissible inline Error Banner with actionable recovery (`"Try again"`, `"Switch to available part"`) + sanitized `requestId` for support. Never silently swallow failed mutations. | Instant banner appearance. |
| **Micro-Interactions** | Subtle PSU wattage bar fill transition (`transition-[width] duration-200 ease-out`); copy-to-clipboard button swaps `Copy` icon → `Check` icon + `"Copied"` for `2s`. | Instant bar width & icon swap. |

---

## 2. Mobile Gesture & Scroll Ergonomics

1. **No Scroll-Hijacking:** Never intercept wheel/touch scroll for 3D zoom or section snapping.
2. **Pull/Swipe Boundaries:** Bottom sheets support downward swipe-to-dismiss only from the drag handle or when inner scroll `scrollTop === 0`, avoiding accidental closes while scrolling long CPU/GPU lists.
3. **Keyboard-Aware Mobile Modals:** Bottom sheets containing search inputs respect `visualViewport` / `dvh` (`max-h-[88dvh]`) so the mobile on-screen keyboard never covers search results or the `"Apply"` button.
