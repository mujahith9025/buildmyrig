# Phase 32 – Asset Licensing & Attribution (`ASSET_LICENSING_AND_ATTRIBUTION.md`)

## 1. Software Dependency
- **`three` & `@types/three`**: MIT License, installed locally in `package.json` after explicit user approval during Phase 32 Step 2.

## 2. 3D Models & Geometry Rights
- **Original Procedural Geometry**: All chassis enclosures and internal hardware meshes rendered in `Pc3DCanvas` are procedurally generated at runtime from documented millimeter specifications (`PROCEDURAL_PARAMETRIC`) authored originally for BuildMyRig.
- **No Unlicensed Third-Party Models**: BuildMyRig copies **zero** NukePC 3D models (`nukepc-build-v2.glb`), proprietary manufacturer CAD files, or paid `img2threejs` generated meshes.
- **Future Custom Assets**: Any future `.glb`/`.gltf` uploads must pass `validateSafe3DAssetUrl` (`/models/...` or authorized Supabase Storage CDN) and carry verified open or commercial redistribution licenses.
