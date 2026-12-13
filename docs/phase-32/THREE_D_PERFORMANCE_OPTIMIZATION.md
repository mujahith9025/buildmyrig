# Phase 32 – 3D Performance Optimization (`THREE_D_PERFORMANCE_OPTIMIZATION.md`)

- **Lazy Bundle Isolation**: `Pc3DCanvas` is imported via `next/dynamic(() => import("./pc-3d-canvas"), { ssr: false })`, ensuring zero `three.js` bytes load on `/` , `/shops`, `/components`, `/compare`, or `/builder`.
- **Adaptive Quality Profiles (`detectThreeDeviceProfile`)**:
  - `LOW_MOBILE` (`viewport < 768px` or `hardwareConcurrency <= 4`): caps `devicePixelRatio` at `1.25`, disables dynamic shadow maps, uses `powerPreference: "low-power"`, and limits antialiasing.
  - `STANDARD`: caps `devicePixelRatio` at `2.0`, enables `PCFSoftShadowMap` at `512x512`.
- **Lightweight Lighting**: Ambient + 2 directional lights (`AmbientLight` + key/rim `DirectionalLight`), avoiding expensive post-processing passes (e.g., no `GTAOPass`).
- **Reduced Motion & Cleanup**: Respects `(prefers-reduced-motion: reduce)` by disabling OrbitControls damping inertia loops; full GPU disposal runs on unmount and WebGL context loss switches smoothly to `Pc2DFallback`.
