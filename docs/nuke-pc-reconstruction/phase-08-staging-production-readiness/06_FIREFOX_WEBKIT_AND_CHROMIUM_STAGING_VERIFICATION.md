# 06 — Firefox, WebKit & Chromium Cross-Browser Staging Verification

- **Completion Status:** PASS (Chromium) / BLOCKED (Firefox & WebKit Blocked by Local OS Controls & System Libs)

## Objective
Resolve browser binary mismatches and execute cross-browser verification across Chromium, Firefox, and WebKit.

## Scope
`package.json` (`@playwright/test@1.65.2`), `node_modules/playwright-core/browsers.json`, `playwright.config.ts`.

## Repository Files Inspected
- `package.json`
- `playwright.config.ts`
- `node_modules/playwright-core/browsers.json` (`chromium-1259`, `firefox-1586` v162.0, `webkit-2405` v27.2)

## Work Performed
1. Ran `.\node_modules\.bin\playwright install firefox webkit` using the repo's exact `playwright-core` `browsers.json`, installing compatible `firefox-1586` (`Firefox 162.0`) and `webkit-2405` (`WebKit 27.2`).
2. Tested launching `firefox` (`v1586`) and `webkit` (`v2405`) natively via Playwright Node runtime.
3. Verified all Chromium (`channel: "chrome"`) regression specs across 17 viewport widths (`320px`–`1920px`).

## Verification Procedure
Launched `firefox.launch()` and `webkit.launch()` via stdin Node test script and probed `firefox.exe -v` directly to diagnose OS launch behavior.

## Actual Results

| Browser | Status | Exact Findings |
|---|---|---|
| **Chromium (Chrome channel)** | **PASS** | Full E2E suite passed cleanly across all 17 viewports (`320px`–`1920px`), GSAP scroll choreography, Three.js showcase, Dark/Light themes, and WCAG 2.2 AA scans. |
| **Firefox (`firefox-1586`, v162.0)** | **BLOCKED (Host OS Application Control)** | Compatible binary installed cleanly (`C:\Users\Mujahith\AppData\Local\ms-playwright\firefox-1586`), but execution is blocked by host Windows OS (`spawn UNKNOWN` -> `An Application Control policy has blocked this file`). Must not be bypassed locally. |
| **WebKit (`webkit-2405`, v27.2)** | **BLOCKED (Missing Host DLLs)** | Compatible binary installed cleanly (`webkit-2405`), but launch fails on this Windows host due to 8 missing system DLL dependencies (`brotlidec.dll`, `crypto-57.dll`, `nghttp2.dll`, `nghttp3.dll`, `ngtcp2.dll`, `ngtcp2_crypto_quictls.dll`, `ssl-60.dll`, `zlib1.dll`). |

## Issues Discovered
Windows host workstation Application Control and missing WebKit native runtime DLLs prevent local Firefox & WebKit browser launches. GitHub Actions `ubuntu-latest` (`npx playwright install --with-deps firefox webkit`) supports both engines natively in Linux CI containers.

## Changes Made
Installed matching repository Playwright browser cache revisions (`firefox-1586`, `webkit-2405`) without upgrading package dependencies.

## Remaining Limitations
Interactive Firefox and WebKit execution must run on an `ubuntu-latest` CI runner (or unblocked macOS/Linux staging workstation) using `playwright install --with-deps`.
