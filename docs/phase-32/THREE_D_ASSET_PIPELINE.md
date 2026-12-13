# Phase 32 – 3D Asset Pipeline & Security (`THREE_D_ASSET_PIPELINE.md`)

## 1. Implemented Asset & Model Strategy
- **Current Format**: Millimeter-scaled procedural parametric Three.js geometry (`PROCEDURAL_PARAMETRIC`) generated dynamically from catalogue specifications (`lengthMm`, `heightMm`, GPU slot width, motherboard form factor, radiator size, case fan dimensions). Zero proprietary external OEM or NukePC `.glb` files are used or bundled.
- **GLB / GLTF Readiness (`src/lib/three/asset-pipeline.ts`)**:
  - `ALLOWED_3D_ASSET_EXTENSIONS` permits only `.glb` and `.gltf`.
  - `validateSafe3DAssetUrl` restricts optional future asset URLs strictly to relative `/models/*.glb` or configured Supabase Storage HTTPS hosts (`https://*.supabase.co`), rejecting third-party origins and unsupported `.obj`/`.fbx` strings.
- **Non-OEM Labeling Guarantee**: Every cabinet and component clearly indicates `"Parametric Scaled Model (Non-OEM)"` / `"Approximate Placeholder"` so customers are never misled into assuming exact OEM surface geometry.
- **Cleanup**: `disposeObject3DResources(scene)` recursively frees geometries, materials, and maps alongside `controls.dispose()` and `renderer.dispose()` on component unmount.
