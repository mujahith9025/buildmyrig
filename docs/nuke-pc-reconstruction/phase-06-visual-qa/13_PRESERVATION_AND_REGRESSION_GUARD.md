# Preservation & Non-Regression Guarantee

## Verified Non-Negotiables Preserved After Phase 06
1. **Commercial Privacy (`price-guard.ts` & Playwright Content Checks):** Zero prices, currency tokens (`₹`, `INR`, `Rs.`, `$` amounts), or totals render anywhere across `/`, `/shops`, `/components`, `/builder`, `/visualizer`, or public APIs (`tests/unit/price-guard.test.ts` + `phase6-portals-qa.spec.ts`).
2. **Backend, Auth, Multi-Vendor Isolation & Roles:** Next.js App Router structure, Supabase SSR authentication, PostgreSQL Row Level Security policies, Shop tenant isolation (`phase14-shops`, `phase37-security`), Super Admin governance (`phase13-admin`), and Shop Owner CRM/inventory workflows remain untouched functionally (`122/122` unit tests passing).
3. **Compatibility Engine, PSU Calculator & WhatsApp Handoff:** Rule-based compatibility validation (`phase21`), build persistence (`phase20`), enquiry lifecycle (`phase23`, `phase26`), and manual click-to-chat WhatsApp message composition (`phase24`) remain 100% functional.
4. **Phase 03, 04 & 05 Fidelity:** Phase 03 Desktop floating glass navbar & Mobile Build Dock remain intact; Phase 04 7-section homepage storytelling & original visual assets remain untouched; Phase 05 GSAP ScrollTrigger choreography + `0` upfront WebGL `<canvas>` elements on `/` remain strictly enforced (`phase5-motion-3d.spec.ts` and `phase6-portals-qa.spec.ts`).
5. **Original IP Compliance:** Zero proprietary NukePC `.glb` assets, brand decals, or proprietary copy were introduced into `BuildMyRig`.
