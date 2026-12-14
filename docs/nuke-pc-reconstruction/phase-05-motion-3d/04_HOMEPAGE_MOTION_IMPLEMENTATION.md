# 04 — Homepage Motion Implementation Across All 7 Sections

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 05

---

## 1. Architecture Pattern (`src/components/customer/home/home-motion-orchestrator.tsx`)

`HomeMotionOrchestrator` is a thin `"use client"` lifecycle wrapper around `#home-story-root` in `src/app/(customer)/page.tsx`. Keeping section shells (`HomeHero`, `HomeWorkloadExplorer`, `HomeShopTrustSection`, `HomeVisualizerSection`) server-rendered preserves streaming SSR HTML while binding progressive GSAP motion through semantic `data-motion="..."` markers:

| Section | Target Attributes | Behaviour | State & Resilience Guarantee |
| --- | --- | --- | --- |
| `HomeHero` | `[data-motion="hero-item"]`, `[data-motion="hero-glow"]` | Upward staggered entrance (`0.65s`, `power3.out`); subtle desktop radial breathing scale loop | Hero remains `opacity: 1` from byte zero; usable if JS or GSAP fails. |
| `HomeWorkloadExplorer` | `[data-motion="workload-card"]` | `ScrollTrigger` staggered upward card lift (`stagger: 0.08s`, `scale: 0.97 -> 1`) + CSS hover image zoom & border glow | Full keyboard focus outline + reduced-motion disablement preserved. |
| `HomeShopTrustSection` | `[data-motion="trust-stage"]` | 5-stage column entrance (`stagger: 0.07s`) entering viewport cleanly | Preserves truthful shop data & avoids fabricated claims. |
| `HomeVisualizerSection` | `[data-motion="visualizer-col"]` | Two-column stage & chapter list reveal (`stagger: 0.12s`) before user activates 3D | Zero WebGL blocking during scroll entry. |
| `HomeHowItWorksSection` | `[data-motion="section-panel"]` | Coordinated left chamfered visual & right accordion column entrance (`0.1s` stagger) | Accordion React state (`openIndex`) stays untouched by GSAP. |
| `HomeFaqSection` | `[data-motion="section-panel"]` | Split heading/intro & FAQ card entrance (`0.1s` stagger) | Accessible `activeId` React toggle state & `aria-expanded` remain independent. |
| `CustomerFooter` | Restrained CSS hover transitions | Maintains instantaneous link availability cleanly above mobile dock | Zero artificial reveal delay on bottom legal links. |
