# Stage 03 — Cross-Device & Cross-Browser Verification

## A. 17-Viewport Responsive Matrix Verified (Chromium)
Zero horizontal overflow (`document.documentElement.scrollWidth - window.innerWidth <= 1`) verified across all **17** viewport widths:
- **Mobile (`320px` – `430px`):** `320x640`, `360x800`, `375x812`, `390x844`, `414x896`, `430x932`.
- **Tablet & Split Transitions:** `640x800`, `768x1024`, `820x1180`, `900x800`, `1024x768`, `1099x800`.
- **Desktop & Wide:** `1100x800`, `1280x800`, `1366x768`, `1440x900`, `1600x900`, `1920x1080`.
- Tested routes include `/`, `/shops`, `/components`, `/builder`, `/visualizer`, `/search`, `/login`, `/register`, `/shop/apply`, `/shop/login`, `/admin/login` (`foundation.spec.ts`, `phase3-navigation.spec.ts`, `phase4-homepage.spec.ts`, `phase5-motion-3d.spec.ts`, `phase38-mobile-a11y.spec.ts`, `phase6-portals-qa.spec.ts`).

## B. Cross-Browser Engine Coverage & Disclosed Limitations
| Browser Engine | Verification Status | Exact Evidence / Limitation |
| --- | --- | --- |
| **Chromium / Google Chrome** | **Verified** | Full E2E suite passing on `channel: "chrome"` (`playwright.config.ts`). |
| **Mozilla Firefox** | **Blocked (Environment Mismatch)** | Local cache contains `firefox-1572` (Firefox `159.0`) while pinned `@playwright/test@1.65.2` expects `firefox-1586`; invoking `firefox-1572` triggers Playwright protocol mismatch `Execution context was destroyed` during navigation. |
| **Apple WebKit** | **Blocked (Environment Mismatch)** | Local cache `webkit-2388\Playwright.exe` exits immediately (`Target page, context or browser has been closed`) under pinned `@playwright/test@1.65.2` on Windows. |

## C. Device-Specific Behavior Verification
- **Mobile:** `CustomerMobileDock` (`+ BUILD NOW`), sticky builder action bars (`bottom-[98px] sm:bottom-4` clearing dock cleanly), touch targets `>= 44px`, bottom `<Sheet>` filters and keyboard Escape closure.
- **Tablet:** Smooth transition at `1099px -> 1100px` between drawer/compact tablet chrome and desktop floating pill navigation (`phase3-navigation.spec.ts`).
- **Desktop:** Persistent `260px` filter rails (`/shops`, `/components`), sticky builder summary dock, `Pc3DCanvas` orbit controls with wheel-scroll hijack guard.
