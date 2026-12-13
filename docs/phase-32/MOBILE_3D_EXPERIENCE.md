# Phase 32 – Mobile 3D Experience & Accessibility Fallback (`MOBILE_3D_EXPERIENCE.md`)

## 1. Mobile Touch Controls & Layout
- `OrbitControls` configured with `ONE: THREE.TOUCH.ROTATE` (single-finger orbit) and `TWO: THREE.TOUCH.DOLLY_PAN` (pinch-to-zoom & pan) inside a `touch-none` container across portrait/landscape mobile screens (`320px+`).
- Dedicated `44px+` mobile controls for Zoom In (`+`), Zoom Out (`-`), Camera Reset, Fullscreen, View Mode tabs (`role="tab"` + `aria-selected`), and `<select>` component inspector alongside mesh tap raycasting (`< 6px` drag threshold).

## 2. Accessibility & Unsupported Hardware Fallback (`Pc2DFallback`)
When WebGL/WebGL2 is disabled, unsupported, encounters `webglcontextlost`, or when the user selects **2D Schematic Fallback**, `Pc3DVisualizer` swaps the canvas for an accessible card matrix displaying cabinet bounds, every placed component's exact millimeter footprint, compatibility fit badges, shop stock labels, and direct **Return to 2D Builder** actions.
