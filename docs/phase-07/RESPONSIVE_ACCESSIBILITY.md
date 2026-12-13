# Phase 07 – Responsive Performance & Accessibility Architecture

**Date:** 2026-12-11  
**Scope:** Task 8 — Responsive media, lazy loading, reduced motion, keyboard & screen-reader support, contrast, focus, safe-area insets, and low-bandwidth behavior.

---

## 1. Responsive Performance & Low-Bandwidth Resilience

| Requirement | Concrete Implementation Standard |
| :--- | :--- |
| **Responsive Images (`next/image`)** | Serve WebP/AVIF via `next/image` with accurate `sizes` (`(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw` for cards; `64px` for builder slot thumbs). Never fetch raw `3000px+` CDN images into `64px` mobile slots. |
| **Explicit Image Dimensions (`CLS <= 0.05`)** | Every image wrapper uses fixed `aspect-square`, `aspect-[4/3]`, or `aspect-video` + `width`/`height` attributes (`component_images.width/height`) so zero layout jump occurs while images stream over slow mobile connections. |
| **Lazy Loading** | Above-the-fold hero/first-screen images use `priority`; below-the-fold shop thumbnails, gallery photos, and component drawer items use native `loading="lazy"` (`decoding="async"`). |
| **Low-Bandwidth Behavior** | Initial Builder load fetches only lightweight active-slot summaries; component search sheets paginate (`20` items/page) with `250ms` search debounce; failed network fetches render instant inline `"Retry"` buttons without losing unsaved `Zustand` / `localStorage` draft selections. |
| **Font Payload Cap** | Max `3` WOFF2 font families (`Inter`, `Space Grotesk`, `JetBrains Mono`) with `display: swap` via `next/font/google`. |

---

## 2. Responsive Accessibility (`WCAG 2.1 AA` Across All Devices)

1. **Skip Link & Logical Tab Order:**
   - First focusable DOM element on every page is `<a href="#main-content" class="sr-only focus:not-sr-only ...">Skip to main content</a>`.
   - Bottom Docks and utility links follow `<main>` in DOM order (fixing NukePC's WhatsApp-before-logo Tab order bug).
2. **Semantic Landmarks & Headings:**
   - Every page wraps primary content in `<main id="main-content">` with `<header>`, `<nav aria-label="...">`, `<footer>`, and **exactly one `<h1>`**.
3. **Screen-Reader Announcements:**
   - Dynamic component filter counts (`"14 compatible motherboards found"`) and PSU wattage updates announce politely via `aria-live="polite"`.
   - Blocking compatibility conflicts and form submission errors use `role="alert"`.
   - Every icon-only button (`Close ×`, `Remove`, `Menu`, `Filter`, `Swap`) has an explicit `aria-label`.
4. **Keyboard & Focus Management:**
   - Bottom Sheets, Side Drawers, and Confirmation Dialogs trap Tab focus when open, close on `Escape`, and restore focus to the invoking trigger button.
   - Visible `:focus-visible` `2px` Cobalt ring (`+2px` offset) on every interactive element; never `outline: none` without a replacement ring.
5. **Color Contrast:**
   - Enforces Phase 06 verified ratios (`>= 4.5:1` text, `>= 3.0:1` UI borders/icons) across Light & Dark themes; compatibility & stock badges always combine **color + icon + text** (never color alone).
6. **Reduced Motion (`prefers-reduced-motion: reduce`):**
   - Disables skeleton pulse animation, button press scaling, and bottom-sheet slide durations (`duration-0` / `transition: none`).
7. **Safe-Area Spacing (iOS/Android Gesture Bars & Notches):**
   - Sticky bottom docks, sticky builder bars, and full-height drawers apply `pb-[env(safe-area-inset-bottom)]` and `pt-[env(safe-area-inset-top)]` with `viewport-fit=cover`.
