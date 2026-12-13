"use client";

import { useEffect, useImperativeHandle, useRef, type RefObject } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { disposeObject3DResources, type ThreeDeviceProfile } from "@/lib/three/asset-pipeline";
import type { PcAssembly3DPlan, PlacedCategoryType } from "@/lib/three/component-placement";
import { EXPLODED_AXES, mmToMeters, type ThreeViewMode } from "@/lib/three/coordinate-system";

export interface Pc3DCanvasHandle {
  resetCamera: () => void;
  zoomBy: (factor: number) => void;
}

interface Pc3DCanvasProps {
  plan: PcAssembly3DPlan;
  viewMode: ThreeViewMode;
  selectedComponentId: string | null;
  deviceProfile: ThreeDeviceProfile;
  onSelectComponent: (componentId: string | null) => void;
  onWebGLFailure: (reason: string) => void;
  canvasControlRef?: RefObject<Pc3DCanvasHandle | null>;
}

const SLOT_COLORS: Record<PlacedCategoryType, number> = {
  motherboard: 0x1e293b,
  processor: 0x64748b,
  ram: 0x0ea5e9,
  gpu: 0x334155,
  ssd: 0x0284c7,
  hdd: 0x475569,
  psu: 0x0f172a,
  "cpu-cooler": 0x94a3b8,
  "case-fans": 0x1e3a8a,
  radiator: 0x1e293b,
};

export function Pc3DCanvas({
  plan,
  viewMode,
  selectedComponentId,
  deviceProfile,
  onSelectComponent,
  onWebGLFailure,
  canvasControlRef,
}: Pc3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const defaultCamPos = new THREE.Vector3(0.56, 0.34, 0.56);
  const defaultTarget = new THREE.Vector3(0, plan.cabinet.outerMm.height * 0.0005, 0);

  useImperativeHandle(canvasControlRef, () => ({
    resetCamera: () => {
      if (!cameraRef.current || !controlsRef.current) return;
      cameraRef.current.position.copy(defaultCamPos);
      controlsRef.current.target.copy(defaultTarget);
      controlsRef.current.update();
    },
    zoomBy: (factor: number) => {
      if (!cameraRef.current || !controlsRef.current) return;
      const cam = cameraRef.current;
      const target = controlsRef.current.target;
      const dir = cam.position.clone().sub(target);
      const nextDist = THREE.MathUtils.clamp(dir.length() * factor, 0.28, 1.8);
      dir.normalize().multiplyScalar(nextDist);
      cam.position.copy(target).add(dir);
      controlsRef.current.update();
    },
  }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: deviceProfile.tier === "STANDARD",
        alpha: true,
        powerPreference: deviceProfile.tier === "LOW_MOBILE" ? "low-power" : "high-performance",
      });
    } catch {
      onWebGLFailure("Unable to initialize WebGL context on this browser.");
      return;
    }

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 320);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, deviceProfile.maxPixelRatio));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = deviceProfile.shadowsEnabled;
    if (deviceProfile.shadowsEnabled) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      onWebGLFailure("WebGL rendering context was lost on this device.");
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 20);
    camera.position.copy(defaultCamPos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !deviceProfile.prefersReducedMotion;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.28;
    controls.maxDistance = 1.8;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.target.copy(defaultTarget);
    controls.update();
    controlsRef.current = controls;

    // Efficient Studio Lighting (no heavy GTAOPass)
    const ambient = new THREE.AmbientLight(0xffffff, 0.78);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 1.35);
    keyLight.position.set(1.2, 1.8, 1.4);
    keyLight.castShadow = deviceProfile.shadowsEnabled;
    if (deviceProfile.shadowsEnabled) {
      keyLight.shadow.mapSize.set(512, 512);
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
    rimLight.position.set(-1.0, 0.9, -1.1);
    scene.add(rimLight);

    // Subtle ground reference grid
    const grid = new THREE.GridHelper(1.2, 16, 0x64748b, 0x334155);
    grid.position.y = 0;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.25;
    scene.add(grid);

    // Build Procedural Parametric Cabinet Enclosure
    const cabGroup = new THREE.Group();
    const w = mmToMeters(plan.cabinet.outerMm.width);
    const h = mmToMeters(plan.cabinet.outerMm.height);
    const d = mmToMeters(plan.cabinet.outerMm.depth);
    const wall = 0.004;

    const isExploded = viewMode === "EXPLODED";
    const isTransparent = viewMode === "TRANSPARENT";
    const isOpenSide = viewMode === "OPEN_SIDE";

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.45,
      transparent: isTransparent,
      opacity: isTransparent ? 0.22 : 1,
    });

    // Bottom base + PSU shroud
    const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(w, wall, d), frameMat);
    baseMesh.position.set(0, wall / 2, 0);
    cabGroup.add(baseMesh);

    const shroudH = mmToMeters(plan.cabinet.mountingZones.psuShroudHeightMm);
    const shroudMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.7,
      metalness: 0.3,
      transparent: isTransparent || isExploded,
      opacity: isTransparent ? 0.14 : isExploded ? 0.35 : 0.85,
    });
    const shroudMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w - wall * 2, wall, d - wall * 2),
      shroudMat,
    );
    shroudMesh.position.set(0, shroudH, 0);
    cabGroup.add(shroudMesh);

    // Motherboard steel tray (-X side)
    const trayMesh = new THREE.Mesh(new THREE.BoxGeometry(wall, h, d), frameMat);
    trayMesh.position.set(-w / 2 + wall / 2, h / 2, 0);
    cabGroup.add(trayMesh);

    // Top panel
    const topMesh = new THREE.Mesh(new THREE.BoxGeometry(w, wall, d), frameMat);
    topMesh.position.set(
      isExploded ? EXPLODED_AXES.TOP_PANEL.x : 0,
      h - wall / 2 + (isExploded ? EXPLODED_AXES.TOP_PANEL.y : 0),
      isExploded ? EXPLODED_AXES.TOP_PANEL.z : 0,
    );
    cabGroup.add(topMesh);

    // Rear panel (-Z)
    const rearMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, wall), frameMat);
    rearMesh.position.set(0, h / 2, -d / 2 + wall / 2);
    cabGroup.add(rearMesh);

    // Front intake bezel (+Z)
    const frontMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.65,
      metalness: 0.25,
      transparent: true,
      opacity: isTransparent ? 0.16 : 0.85,
    });
    const frontMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, wall), frontMat);
    frontMesh.position.set(
      isExploded ? EXPLODED_AXES.FRONT_MESH_PANEL.x : 0,
      h / 2 + (isExploded ? EXPLODED_AXES.FRONT_MESH_PANEL.y : 0),
      d / 2 - wall / 2 + (isExploded ? EXPLODED_AXES.FRONT_MESH_PANEL.z : 0),
    );
    cabGroup.add(frontMesh);

    // Tempered Glass Side Panel (+X)
    if (!isOpenSide) {
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x94a3b8,
        roughness: 0.15,
        metalness: 0.1,
        transparent: true,
        opacity: isTransparent ? 0.12 : 0.28,
        depthWrite: false,
      });
      const glassMesh = new THREE.Mesh(new THREE.BoxGeometry(0.003, h - 0.01, d - 0.01), glassMat);
      glassMesh.position.set(
        w / 2 - 0.002 + (isExploded ? EXPLODED_AXES.GLASS_SIDE_PANEL.x : 0),
        h / 2,
        0,
      );
      cabGroup.add(glassMesh);
    }

    // Crisp outer chassis wireframe silhouette
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
    const wireframe = new THREE.LineSegments(
      boxEdges,
      new THREE.LineBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.55 }),
    );
    wireframe.position.set(0, h / 2, 0);
    cabGroup.add(wireframe);

    scene.add(cabGroup);

    // Place Internal Component Meshes
    const clickableMeshes: THREE.Mesh[] = [];
    for (const node of plan.nodes) {
      const nw = mmToMeters(node.dimensionsMm.width);
      const nh = mmToMeters(node.dimensionsMm.height);
      const nd = mmToMeters(node.dimensionsMm.depth);

      const isSelected = selectedComponentId === node.componentId;
      const isConflict = node.clearanceStatus === "CONFLICT";
      const baseColor = SLOT_COLORS[node.slotType] ?? 0x475569;

      const mat = new THREE.MeshStandardMaterial({
        color: isConflict ? 0xef4444 : isSelected ? 0x06b6d4 : baseColor,
        emissive: isConflict ? 0x7f1d1d : isSelected ? 0x0e7490 : 0x000000,
        emissiveIntensity: isConflict || isSelected ? 0.45 : 0,
        roughness: 0.45,
        metalness: 0.35,
      });

      const geo =
        node.slotType === "case-fans"
          ? new THREE.CylinderGeometry(nh / 2, nh / 2, nd, 16)
          : new THREE.BoxGeometry(nw, nh, nd);

      const mesh = new THREE.Mesh(geo, mat);
      if (node.slotType === "case-fans") {
        mesh.rotation.x = Math.PI / 2;
      }

      mesh.position.set(
        node.position.x + (isExploded ? node.explodedOffset.x : 0),
        node.position.y + (isExploded ? node.explodedOffset.y : 0),
        node.position.z + (isExploded ? node.explodedOffset.z : 0),
      );
      mesh.castShadow = deviceProfile.shadowsEnabled;
      mesh.receiveShadow = deviceProfile.shadowsEnabled;
      mesh.userData = { componentId: node.componentId };

      const edgeMat = new THREE.LineBasicMaterial({
        color: isConflict ? 0xfca5a5 : isSelected ? 0x67e8f9 : 0x94a3b8,
      });
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      mesh.add(edges);

      scene.add(mesh);
      clickableMeshes.push(mesh);

      if (viewMode === "FOCUS_COMPONENT" && isSelected) {
        controls.target.copy(mesh.position);
        camera.position.set(mesh.position.x + 0.36, mesh.position.y + 0.16, mesh.position.z + 0.36);
        controls.update();
      }
    }

    // Interactive click/tap component inspection raycaster
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (ev: PointerEvent) => {
      downX = ev.clientX;
      downY = ev.clientY;
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - downX, ev.clientY - downY);
      if (dist > 6) return; // Ignore drag orbits
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const compId = hits[0]!.object.userData?.componentId;
        onSelectComponent(typeof compId === "string" ? compId : null);
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    // ResizeObserver for mobile portrait/landscape & fullscreen switches
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const wNext = Math.max(container.clientWidth, 280);
      const hNext = Math.max(container.clientHeight, 320);
      camera.aspect = wNext / hNext;
      camera.updateProjectionMatrix();
      renderer.setSize(wNext, hNext);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const renderLoop = () => {
      rafId = window.requestAnimationFrame(renderLoop);
      controls.update();
      renderer.render(scene, camera);
    };
    renderLoop();

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);
      controls.dispose();
      disposeObject3DResources(scene);
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, viewMode, selectedComponentId, deviceProfile]);

  return (
    <div
      ref={containerRef}
      role="region"
      data-testid="three-canvas-stage"
      aria-label="Interactive 3D PC cabinet viewport. Drag to rotate, scroll or pinch to zoom, tap a component to inspect."
      className="h-[340px] w-full touch-none overflow-hidden rounded-xl bg-gradient-to-b from-slate-950 to-slate-900 sm:h-[440px] lg:h-[520px]"
    />
  );
}
