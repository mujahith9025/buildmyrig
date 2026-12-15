"use client";

import { useEffect, useImperativeHandle, useRef, type RefObject } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { disposeObject3DResources, type ThreeDeviceProfile } from "@/lib/three/asset-pipeline";
import type { PcAssembly3DPlan, PlacedCategoryType } from "@/lib/three/component-placement";
import { EXPLODED_AXES, mmToMeters, type ThreeViewMode } from "@/lib/three/coordinate-system";
import { cn } from "@/lib/utils";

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
  accentTheme?: "cyan" | "ember";
  interactiveWheelGuard?: boolean;
  glassFadeOverride?: boolean;
  focusSelectedCamera?: boolean;
  onWheelUnlockChange?: (unlocked: boolean) => void;
  onUserCameraInteract?: () => void;
  className?: string;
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

const EMBER_SLOT_COLORS: Record<PlacedCategoryType, number> = {
  motherboard: 0x18181b,
  processor: 0x52525b,
  ram: 0x3f3f46,
  gpu: 0x27272a,
  ssd: 0x52525b,
  hdd: 0x3f3f46,
  psu: 0x141418,
  "cpu-cooler": 0x71717a,
  "case-fans": 0x27272a,
  radiator: 0x18181b,
};

interface MeshHighlightBinding {
  componentId: string;
  slotType: PlacedCategoryType;
  clearanceStatus: "FITS" | "CONFLICT" | "NEEDS_REVIEW";
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  edgeMaterial: THREE.LineBasicMaterial;
}

function applySelectionVisuals(
  bindings: MeshHighlightBinding[],
  glassMat: THREE.MeshPhysicalMaterial | null,
  selectedComponentId: string | null,
  viewMode: ThreeViewMode,
  accentTheme: "cyan" | "ember",
  glassFadeOverride: boolean,
) {
  const isEmber = accentTheme === "ember";
  const colorMap = isEmber ? EMBER_SLOT_COLORS : SLOT_COLORS;
  const selectColor = isEmber ? 0xf05123 : 0x06b6d4;
  const selectEmissive = isEmber ? 0x7e1e17 : 0x0e7490;
  const selectEdge = isEmber ? 0xff845f : 0x67e8f9;
  const defaultEdge = isEmber ? 0x71717a : 0x94a3b8;

  for (const binding of bindings) {
    const isSelected = binding.componentId === selectedComponentId;
    const isConflict = binding.clearanceStatus === "CONFLICT";
    const baseColor = colorMap[binding.slotType] ?? 0x475569;

    binding.material.color.setHex(isConflict ? 0xef4444 : isSelected ? selectColor : baseColor);
    binding.material.emissive.setHex(
      isConflict ? 0x7f1d1d : isSelected ? selectEmissive : 0x000000,
    );
    binding.material.setValues({ emissiveIntensity: isConflict || isSelected ? 0.45 : 0 });
    binding.edgeMaterial.color.setHex(
      isConflict ? 0xfca5a5 : isSelected ? selectEdge : defaultEdge,
    );
  }

  if (glassMat) {
    glassMat.setValues({ opacity: viewMode === "TRANSPARENT" || glassFadeOverride ? 0.12 : 0.28 });
    glassMat.needsUpdate = true;
  }
}

export function Pc3DCanvas({
  plan,
  viewMode,
  selectedComponentId,
  deviceProfile,
  onSelectComponent,
  onWebGLFailure,
  canvasControlRef,
  accentTheme = "cyan",
  interactiveWheelGuard = false,
  glassFadeOverride = false,
  focusSelectedCamera = false,
  onWheelUnlockChange,
  onUserCameraInteract,
  className,
}: Pc3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const bindingsRef = useRef<MeshHighlightBinding[]>([]);
  const glassMaterialRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const flyGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  const selectedIdRef = useRef<string | null>(selectedComponentId);
  const glassFadeRef = useRef<boolean>(glassFadeOverride);
  const focusSelectedRef = useRef<boolean>(focusSelectedCamera);
  const onSelectRef = useRef(onSelectComponent);
  const onFailureRef = useRef(onWebGLFailure);
  const onWheelChangeRef = useRef(onWheelUnlockChange);
  const onInteractRef = useRef(onUserCameraInteract);

  useEffect(() => {
    selectedIdRef.current = selectedComponentId;
    glassFadeRef.current = glassFadeOverride;
    focusSelectedRef.current = focusSelectedCamera;
    onSelectRef.current = onSelectComponent;
    onFailureRef.current = onWebGLFailure;
    onWheelChangeRef.current = onWheelUnlockChange;
    onInteractRef.current = onUserCameraInteract;
  });

  const defaultCamPos = new THREE.Vector3(0.56, 0.34, 0.56);
  const defaultTarget = new THREE.Vector3(0, plan.cabinet.outerMm.height * 0.0005, 0);

  useImperativeHandle(canvasControlRef, () => ({
    resetCamera: () => {
      if (!cameraRef.current || !controlsRef.current) return;
      if (deviceProfile.prefersReducedMotion) {
        flyGoalRef.current = null;
        cameraRef.current.position.copy(defaultCamPos);
        controlsRef.current.target.copy(defaultTarget);
        controlsRef.current.update();
      } else {
        flyGoalRef.current = {
          pos: defaultCamPos.clone(),
          target: defaultTarget.clone(),
        };
      }
    },
    zoomBy: (factor: number) => {
      if (!cameraRef.current || !controlsRef.current) return;
      flyGoalRef.current = null;
      const cam = cameraRef.current;
      const target = controlsRef.current.target;
      const dir = cam.position.clone().sub(target);
      const nextDist = THREE.MathUtils.clamp(dir.length() * factor, 0.28, 1.8);
      dir.normalize().multiplyScalar(nextDist);
      cam.position.copy(target).add(dir);
      controlsRef.current.update();
    },
  }));

  // Main scene construction lifecycle (only rebuilds when plan/mode/profile/theme changes)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isEmber = accentTheme === "ember";
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: deviceProfile.tier === "STANDARD",
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: deviceProfile.tier === "LOW_MOBILE" ? "low-power" : "high-performance",
      });
    } catch {
      onFailureRef.current("Unable to initialize WebGL context on this browser.");
      return;
    }

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 320);

    renderer.setClearColor(isEmber ? 0x0b0b0d : 0x0f172a, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, deviceProfile.maxPixelRatio));
    renderer.setSize(width, height);
    renderer.domElement.style.display = "block";
    renderer.shadowMap.enabled = deviceProfile.shadowsEnabled;
    if (deviceProfile.shadowsEnabled) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      onFailureRef.current("WebGL rendering context was lost on this device.");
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
    controls.enableZoom = !interactiveWheelGuard;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.target.copy(defaultTarget);
    controls.update();
    controlsRef.current = controls;

    const handleControlStart = () => {
      flyGoalRef.current = null;
      onInteractRef.current?.();
    };
    controls.addEventListener("start", handleControlStart);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, isEmber ? 0.85 : 0.78);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(
      isEmber ? 0xfaf7f5 : 0xf8fafc,
      isEmber ? 1.45 : 1.35,
    );
    keyLight.position.set(1.2, 1.8, 1.4);
    keyLight.castShadow = deviceProfile.shadowsEnabled;
    if (deviceProfile.shadowsEnabled) {
      keyLight.shadow.mapSize.set(512, 512);
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
      isEmber ? 0xff6a3d : 0x38bdf8,
      isEmber ? 0.65 : 0.45,
    );
    rimLight.position.set(-1.0, 0.9, -1.1);
    scene.add(rimLight);

    // Floor reference grid
    const grid = new THREE.GridHelper(
      1.2,
      16,
      isEmber ? 0x52525b : 0x64748b,
      isEmber ? 0x27272a : 0x334155,
    );
    grid.position.y = 0;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = isEmber ? 0.28 : 0.25;
    scene.add(grid);

    // Cabinet enclosure
    const cabGroup = new THREE.Group();
    const w = mmToMeters(plan.cabinet.outerMm.width);
    const h = mmToMeters(plan.cabinet.outerMm.height);
    const d = mmToMeters(plan.cabinet.outerMm.depth);
    const wall = 0.004;

    const isExploded = viewMode === "EXPLODED";
    const isTransparent = viewMode === "TRANSPARENT";
    const isOpenSide = viewMode === "OPEN_SIDE";

    const frameMat = new THREE.MeshStandardMaterial({
      color: isEmber ? 0x18181c : 0x1e293b,
      roughness: 0.55,
      metalness: 0.45,
      transparent: isTransparent,
      opacity: isTransparent ? 0.22 : 1,
    });

    const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(w, wall, d), frameMat);
    baseMesh.position.set(0, wall / 2, 0);
    cabGroup.add(baseMesh);

    const shroudH = mmToMeters(plan.cabinet.mountingZones.psuShroudHeightMm);
    const shroudMat = new THREE.MeshStandardMaterial({
      color: isEmber ? 0x111114 : 0x0f172a,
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

    const trayMesh = new THREE.Mesh(new THREE.BoxGeometry(wall, h, d), frameMat);
    trayMesh.position.set(-w / 2 + wall / 2, h / 2, 0);
    cabGroup.add(trayMesh);

    const topMesh = new THREE.Mesh(new THREE.BoxGeometry(w, wall, d), frameMat);
    topMesh.position.set(
      isExploded ? EXPLODED_AXES.TOP_PANEL.x : 0,
      h - wall / 2 + (isExploded ? EXPLODED_AXES.TOP_PANEL.y : 0),
      isExploded ? EXPLODED_AXES.TOP_PANEL.z : 0,
    );
    cabGroup.add(topMesh);

    const rearMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, wall), frameMat);
    rearMesh.position.set(0, h / 2, -d / 2 + wall / 2);
    cabGroup.add(rearMesh);

    const frontMat = new THREE.MeshStandardMaterial({
      color: isEmber ? 0x26262c : 0x334155,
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

    glassMaterialRef.current = null;
    if (!isOpenSide) {
      const baseGlassOpacity = isTransparent || glassFadeRef.current ? 0.12 : 0.28;
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: isEmber ? 0xd4d4dc : 0x94a3b8,
        roughness: 0.15,
        metalness: 0.1,
        transparent: true,
        opacity: baseGlassOpacity,
        depthWrite: false,
      });
      glassMaterialRef.current = glassMat;
      const glassMesh = new THREE.Mesh(new THREE.BoxGeometry(0.003, h - 0.01, d - 0.01), glassMat);
      glassMesh.position.set(
        w / 2 - 0.002 + (isExploded ? EXPLODED_AXES.GLASS_SIDE_PANEL.x : 0),
        h / 2,
        0,
      );
      cabGroup.add(glassMesh);
    }

    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
    const wireframe = new THREE.LineSegments(
      boxEdges,
      new THREE.LineBasicMaterial({
        color: isEmber ? 0x52525b : 0x475569,
        transparent: true,
        opacity: 0.55,
      }),
    );
    wireframe.position.set(0, h / 2, 0);
    cabGroup.add(wireframe);

    scene.add(cabGroup);

    // Component meshes + subtle rotor fan accents
    const clickableMeshes: THREE.Mesh[] = [];
    const fanSpinNodes: THREE.Object3D[] = [];
    const bindings: MeshHighlightBinding[] = [];
    const colorMap = isEmber ? EMBER_SLOT_COLORS : SLOT_COLORS;

    for (const node of plan.nodes) {
      const nw = mmToMeters(node.dimensionsMm.width);
      const nh = mmToMeters(node.dimensionsMm.height);
      const nd = mmToMeters(node.dimensionsMm.depth);

      const isSelected = selectedIdRef.current === node.componentId;
      const isConflict = node.clearanceStatus === "CONFLICT";
      const baseColor = colorMap[node.slotType] ?? 0x475569;

      const selectColor = isEmber ? 0xf05123 : 0x06b6d4;
      const selectEmissive = isEmber ? 0x7e1e17 : 0x0e7490;
      const selectEdge = isEmber ? 0xff845f : 0x67e8f9;
      const defaultEdge = isEmber ? 0x71717a : 0x94a3b8;

      const mat = new THREE.MeshStandardMaterial({
        color: isConflict ? 0xef4444 : isSelected ? selectColor : baseColor,
        emissive: isConflict ? 0x7f1d1d : isSelected ? selectEmissive : 0x000000,
        emissiveIntensity: isConflict || isSelected ? 0.45 : 0,
        roughness: 0.45,
        metalness: 0.35,
      });

      const geo =
        node.slotType === "case-fans"
          ? new THREE.CylinderGeometry(nh / 2, nh / 2, nd, 18)
          : new THREE.BoxGeometry(nw, nh, nd);

      const mesh = new THREE.Mesh(geo, mat);
      if (node.slotType === "case-fans") {
        mesh.rotation.x = Math.PI / 2;
        const spokeGroup = new THREE.Group();
        const spokeGeo = new THREE.BoxGeometry(nh * 0.78, nd * 1.05, 0.005);
        const spokeMat = new THREE.MeshStandardMaterial({
          color: isEmber ? 0xf05123 : 0x38bdf8,
          emissive: isEmber ? 0x7e1e17 : 0x0369a1,
          emissiveIntensity: 0.35,
        });
        const spokeA = new THREE.Mesh(spokeGeo, spokeMat);
        const spokeB = new THREE.Mesh(spokeGeo, spokeMat);
        spokeB.rotation.y = Math.PI / 2;
        spokeGroup.add(spokeA, spokeB);
        mesh.add(spokeGroup);
        fanSpinNodes.push(spokeGroup);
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
        color: isConflict ? 0xfca5a5 : isSelected ? selectEdge : defaultEdge,
      });
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      mesh.add(edges);

      scene.add(mesh);
      clickableMeshes.push(mesh);
      bindings.push({
        componentId: node.componentId,
        slotType: node.slotType,
        clearanceStatus: node.clearanceStatus,
        mesh,
        material: mat,
        edgeMaterial: edgeMat,
      });
    }
    bindingsRef.current = bindings;

    // Initial selection camera focus when entering FOCUS_COMPONENT
    if ((viewMode === "FOCUS_COMPONENT" || focusSelectedRef.current) && selectedIdRef.current) {
      const targetBinding = bindings.find((b) => b.componentId === selectedIdRef.current);
      if (targetBinding) {
        controls.target.copy(targetBinding.mesh.position);
        camera.position.set(
          targetBinding.mesh.position.x + 0.36,
          targetBinding.mesh.position.y + 0.16,
          targetBinding.mesh.position.z + 0.36,
        );
        controls.update();
      }
    }

    // Raycast click/tap selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const unlockWheelZoom = () => {
      if (!interactiveWheelGuard || controls.enableZoom) return;
      controls.enableZoom = true;
      onWheelChangeRef.current?.(true);
    };

    const lockWheelZoom = () => {
      if (!interactiveWheelGuard || !controls.enableZoom) return;
      controls.enableZoom = false;
      onWheelChangeRef.current?.(false);
    };

    const onWheelAttempt = (ev: WheelEvent) => {
      if (!interactiveWheelGuard) return;
      if (ev.ctrlKey) {
        controls.enableZoom = true;
        onWheelChangeRef.current?.(true);
      }
    };

    const onPointerDown = (ev: PointerEvent) => {
      downX = ev.clientX;
      downY = ev.clientY;
      unlockWheelZoom();
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - downX, ev.clientY - downY);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const compId = hits[0]!.object.userData?.componentId;
        onSelectRef.current(typeof compId === "string" ? compId : null);
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointerleave", lockWheelZoom);
    renderer.domElement.addEventListener("wheel", onWheelAttempt, { passive: true });

    // ResizeObserver
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const wNext = Math.max(container.clientWidth, 280);
      const hNext = Math.max(container.clientHeight, 320);
      camera.aspect = wNext / hNext;
      camera.updateProjectionMatrix();
      renderer.setSize(wNext, hNext);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    // Visibility-aware animation loop pausing offscreen to spare GPU
    let rafId = 0;
    let isVisible = true;
    let lastTime = performance.now();

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const renderLoop = (now: number) => {
      if (!isVisible) {
        rafId = 0;
        return;
      }
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!deviceProfile.prefersReducedMotion) {
        for (const fan of fanSpinNodes) {
          fan.rotation.y += dt * 4.2;
        }
      }

      const goal = flyGoalRef.current;
      if (goal) {
        const lambda = 6.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.pos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.pos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.pos.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, goal.target.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, goal.target.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, goal.target.z, lambda, dt);

        if (
          camera.position.distanceTo(goal.pos) < 0.008 &&
          controls.target.distanceTo(goal.target) < 0.008
        ) {
          camera.position.copy(goal.pos);
          controls.target.copy(goal.target);
          flyGoalRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(renderLoop);
    };

    const startLoop = () => {
      if (rafId === 0 && isVisible) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(renderLoop);
      }
    };

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isVisible = entry.isIntersecting;
              if (isVisible) {
                startLoop();
              } else {
                stopLoop();
              }
            },
            { threshold: 0.05 },
          )
        : null;
    io?.observe(container);

    // Paint initial frame synchronously so the stage never shows a blank dark frame before RAF/IO ticks
    controls.update();
    renderer.render(scene, camera);
    startLoop();

    return () => {
      isVisible = false;
      stopLoop();
      io?.disconnect();
      resizeObserver.disconnect();
      controls.removeEventListener("start", handleControlStart);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointerleave", lockWheelZoom);
      renderer.domElement.removeEventListener("wheel", onWheelAttempt);
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);
      bindingsRef.current = [];
      glassMaterialRef.current = null;
      controls.dispose();
      disposeObject3DResources(scene);
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, viewMode, deviceProfile, accentTheme, interactiveWheelGuard]);

  // Lightweight live material, glass translucency & smooth camera fly-to without scene teardown
  useEffect(() => {
    applySelectionVisuals(
      bindingsRef.current,
      glassMaterialRef.current,
      selectedComponentId,
      viewMode,
      accentTheme,
      glassFadeOverride,
    );

    if ((viewMode === "FOCUS_COMPONENT" || focusSelectedCamera) && selectedComponentId) {
      const targetBinding = bindingsRef.current.find((b) => b.componentId === selectedComponentId);
      if (targetBinding && cameraRef.current && controlsRef.current) {
        const nextTarget = targetBinding.mesh.position.clone();
        const nextPos = new THREE.Vector3(
          nextTarget.x + 0.38,
          nextTarget.y + 0.15,
          nextTarget.z + 0.38,
        );
        if (deviceProfile.prefersReducedMotion) {
          flyGoalRef.current = null;
          controlsRef.current.target.copy(nextTarget);
          cameraRef.current.position.copy(nextPos);
          controlsRef.current.update();
        } else {
          flyGoalRef.current = { pos: nextPos, target: nextTarget };
        }
      }
    }
  }, [
    selectedComponentId,
    viewMode,
    accentTheme,
    glassFadeOverride,
    focusSelectedCamera,
    deviceProfile.prefersReducedMotion,
  ]);

  return (
    <div
      ref={containerRef}
      role="region"
      data-testid="three-canvas-stage"
      aria-label="Interactive 3D PC cabinet viewport. Drag to rotate, tap a component to inspect, or click inside to zoom."
      className={cn(
        "h-[340px] w-full touch-none overflow-hidden rounded-xl bg-gradient-to-b from-slate-950 to-slate-900 sm:h-[440px] lg:h-[520px]",
        className,
      )}
    />
  );
}
