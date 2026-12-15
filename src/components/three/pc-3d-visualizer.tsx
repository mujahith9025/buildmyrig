"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  Cpu,
  Eye,
  Maximize2,
  Minimize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Pc2DFallback } from "@/components/three/pc-2d-fallback";
import type { Pc3DCanvasHandle } from "@/components/three/pc-3d-canvas";
import {
  evaluateBuilderConfiguration,
  type BuilderSelectedSlotItem,
} from "@/lib/builder/compatibility";
import type { PcBuildPurpose } from "@/lib/builder/selection-rules";
import { detectThreeDeviceProfile, type ThreeDeviceProfile } from "@/lib/three/asset-pipeline";
import { build3DAssemblyPlan } from "@/lib/three/component-placement";
import {
  THREE_VIEW_MODES,
  THREE_VIEW_MODE_LABELS,
  type ThreeViewMode,
} from "@/lib/three/coordinate-system";

const LazyPc3DCanvas = dynamic(() => import("./pc-3d-canvas").then((m) => m.Pc3DCanvas), {
  ssr: false,
  loading: () => <Skeleton className="h-[340px] w-full rounded-xl sm:h-[440px] lg:h-[520px]" />,
});

interface Pc3DVisualizerProps {
  buildId: string | null;
  buildName: string;
  purpose: PcBuildPurpose | null;
  items: BuilderSelectedSlotItem[];
  shopName: string | null;
  savedBuildOptions?: Array<{ id: string; name: string }>;
}

const SSR_DEVICE_SNAPSHOT: { ready: boolean; profile: ThreeDeviceProfile; reason: string | null } =
  {
    ready: true,
    profile: {
      tier: "STANDARD",
      maxPixelRatio: 1.5,
      shadowsEnabled: true,
      maxPolygonBudget: 80_000,
      prefersReducedMotion: false,
    },
    reason: null,
  };

let cachedClientSnapshot: {
  ready: boolean;
  profile: ThreeDeviceProfile;
  reason: string | null;
} | null = null;

function subscribeNoop() {
  return () => undefined;
}

function getClientDeviceSnapshot() {
  if (!cachedClientSnapshot) {
    const detected = detectThreeDeviceProfile();
    cachedClientSnapshot = {
      ready: detected.capability === "WEBGL_READY",
      profile: detected.profile,
      reason: detected.reason,
    };
  }
  return cachedClientSnapshot;
}

function getServerDeviceSnapshot() {
  return SSR_DEVICE_SNAPSHOT;
}

interface Wizard3DPreviewSnapshot {
  buildName?: string;
  purpose?: PcBuildPurpose | null;
  items?: BuilderSelectedSlotItem[];
}

let cachedRawWizardPreview: string | null = null;
let cachedParsedWizardPreview: Wizard3DPreviewSnapshot | null = null;

function getClientWizardPreviewSnapshot(): Wizard3DPreviewSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem("buildmyrig_wizard_3d_preview");
    if (raw === cachedRawWizardPreview) {
      return cachedParsedWizardPreview;
    }
    cachedRawWizardPreview = raw;
    if (!raw) {
      cachedParsedWizardPreview = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Wizard3DPreviewSnapshot;
    cachedParsedWizardPreview =
      Array.isArray(parsed.items) && parsed.items.length > 0 ? parsed : null;
    return cachedParsedWizardPreview;
  } catch {
    return null;
  }
}

function getServerWizardPreviewSnapshot(): Wizard3DPreviewSnapshot | null {
  return null;
}

export function Pc3DVisualizer({
  buildId,
  buildName: initialBuildName,
  purpose: initialPurpose,
  items: initialItems,
  shopName,
  savedBuildOptions = [],
}: Pc3DVisualizerProps) {
  const wizardDraft = useSyncExternalStore(
    subscribeNoop,
    getClientWizardPreviewSnapshot,
    getServerWizardPreviewSnapshot,
  );
  const useWizardDraft =
    !buildId && initialItems.length === 0 && Boolean(wizardDraft?.items?.length);
  const items = useWizardDraft ? wizardDraft!.items! : initialItems;
  const buildName =
    useWizardDraft && wizardDraft?.buildName?.trim()
      ? wizardDraft.buildName.trim()
      : initialBuildName;
  const purpose = useWizardDraft && wizardDraft?.purpose ? wizardDraft.purpose : initialPurpose;

  const [viewMode, setViewMode] = useState<ThreeViewMode>("OPEN_SIDE");
  const [userSelectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const selectedComponentId = userSelectedComponentId ?? items[0]?.component.id ?? null;
  const [force2DFallback, setForce2DFallback] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const deviceInfo = useSyncExternalStore(
    subscribeNoop,
    getClientDeviceSnapshot,
    getServerDeviceSnapshot,
  );

  const viewportWrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasControlRef = useRef<Pc3DCanvasHandle | null>(null);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const evaluation = useMemo(() => evaluateBuilderConfiguration(items, purpose), [items, purpose]);
  const plan = useMemo(() => build3DAssemblyPlan(items, evaluation), [items, evaluation]);

  const selectedNode =
    plan.nodes.find((n) => n.componentId === selectedComponentId) ?? plan.nodes[0] ?? null;

  async function toggleFullscreen() {
    const el = viewportWrapperRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Browser blocked fullscreen request; non-fatal
    }
  }

  const returnToBuilderHref = buildId ? `/builder?buildId=${buildId}` : "/builder";
  const show2DFallback = force2DFallback || !deviceInfo.ready || Boolean(webglError);

  return (
    <div className="min-w-0 space-y-5">
      {/* Header Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">
              <Box className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              3D Build Visualization
            </Badge>
            <Badge variant="neutral">
              {plan.cabinet.representationType === "PROCEDURAL_PARAMETRIC"
                ? "Parametric Scaled Model (Non-OEM)"
                : "Licensed GLB Asset"}
            </Badge>
            {shopName ? <Badge variant="info">{shopName}</Badge> : null}
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {buildName}
          </h1>
          <p className="max-w-3xl text-xs text-muted-foreground sm:text-sm">
            Inspect internal layout, component dimensions, and cabinet clearances in 3D. Rotating or
            inspecting components preserves your saved configuration cleanly.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild className="min-h-11">
            <Link href={returnToBuilderHref}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Return to 2D Builder</span>
            </Link>
          </Button>
          <Button
            type="button"
            variant={show2DFallback ? "primary" : "outline"}
            size="sm"
            className="min-h-11"
            onClick={() => setForce2DFallback((prev) => !prev)}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>{show2DFallback ? "Try 3D View" : "2D Schematic Fallback"}</span>
          </Button>
        </div>
      </div>

      {/* Saved Builds Switcher when authenticated */}
      {savedBuildOptions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-3 text-xs">
          <span className="font-semibold text-foreground">Inspect Saved Build:</span>
          {savedBuildOptions.slice(0, 6).map((b) => (
            <Button
              key={b.id}
              size="sm"
              variant={buildId === b.id ? "primary" : "outline"}
              asChild
              className="min-h-11"
            >
              <Link href={`/visualizer?buildId=${b.id}`}>{b.name}</Link>
            </Button>
          ))}
        </div>
      ) : null}

      {/* Cabinet & Compatibility Warnings */}
      {plan.hasPhysicalConflict ? (
        <Alert variant="error">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Physical Clearance or Compatibility Conflict Detected</AlertTitle>
          <AlertDescription className="text-xs">
            Components highlighted in red inside the chassis fail documented compatibility or fit
            checks. Return to the 2D PC Builder to replace conflicting hardware.
          </AlertDescription>
        </Alert>
      ) : null}

      <Alert variant="info">
        <AlertTitle>Geometry &amp; Scale Accuracy Notice</AlertTitle>
        <AlertDescription className="text-xs">{plan.cabinet.disclaimer}</AlertDescription>
      </Alert>

      {/* Main Responsive Viewport + Component Inspector Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div
          ref={viewportWrapperRef}
          className="space-y-3 rounded-2xl border border-border bg-surface p-3.5 sm:p-4 lg:col-span-8"
        >
          {/* View Mode Selector Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="flex flex-wrap gap-1.5"
              role="tablist"
              aria-label="3D cabinet view modes"
            >
              {THREE_VIEW_MODES.map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={viewMode === mode}
                  size="sm"
                  variant={viewMode === mode ? "primary" : "outline"}
                  onClick={() => setViewMode(mode)}
                  className="min-h-11"
                >
                  {THREE_VIEW_MODE_LABELS[mode]}
                </Button>
              ))}
            </div>

            {!show2DFallback ? (
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Zoom in 3D view"
                  onClick={() => canvasControlRef.current?.zoomBy(0.82)}
                  className="min-h-11 min-w-11"
                >
                  <ZoomIn className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Zoom out 3D view"
                  onClick={() => canvasControlRef.current?.zoomBy(1.22)}
                  className="min-h-11 min-w-11"
                >
                  <ZoomOut className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => canvasControlRef.current?.resetCamera()}
                  className="min-h-11"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                  onClick={() => void toggleFullscreen()}
                  className="min-h-11 min-w-11"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
              </div>
            ) : null}
          </div>

          {/* 3D Canvas OR Accessible 2D Fallback */}
          {show2DFallback ? (
            <Pc2DFallback
              plan={plan}
              fallbackReason={
                webglError ??
                deviceInfo.reason ??
                "2D Schematic View selected manually for low-power inspection."
              }
              selectedComponentId={selectedComponentId}
              onSelectComponent={(cid) => setSelectedComponentId(cid)}
            />
          ) : (
            <LazyPc3DCanvas
              plan={plan}
              viewMode={viewMode}
              selectedComponentId={selectedComponentId}
              deviceProfile={deviceInfo.profile}
              onSelectComponent={(cid) => setSelectedComponentId(cid)}
              onWebGLFailure={(reason) => setWebglError(reason)}
              canvasControlRef={canvasControlRef}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>
              Controls: 1-finger / mouse drag to rotate &middot; Pinch / scroll to zoom &middot; Tap
              any part to inspect.
            </span>
            <span>
              Quality tier:{" "}
              {deviceInfo.profile.tier === "LOW_MOBILE" ? "Mobile Optimized" : "Desktop Standard"}
              {deviceInfo.profile.prefersReducedMotion ? " (Reduced Motion)" : ""}
            </span>
          </div>
        </div>

        {/* Right Side Inspection Panel */}
        <aside className="space-y-4 lg:col-span-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Component Inspector</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Tap a 3D mesh or select a placed component below to view clearances &amp; stock.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {plan.nodes.length === 0 ? (
                <div className="space-y-2 rounded-lg border border-dashed border-border p-4 text-center text-muted-foreground">
                  <p>No internal components in your build yet.</p>
                  <Button size="sm" asChild>
                    <Link href="/builder">Select Components in 2D Builder</Link>
                  </Button>
                </div>
              ) : (
                <>
                  <select
                    aria-label="Inspect placed 3D component"
                    value={selectedNode?.componentId ?? ""}
                    onChange={(e) => setSelectedComponentId(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-xs"
                  >
                    {plan.nodes.map((n) => (
                      <option key={n.nodeId} value={n.componentId}>
                        {n.categoryName}: {n.brand} {n.modelName}
                      </option>
                    ))}
                  </select>

                  {selectedNode ? (
                    <div className="space-y-2.5 rounded-xl border border-border bg-surface-elevated p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <Badge variant="neutral">{selectedNode.categoryName}</Badge>
                        <Badge
                          variant={
                            selectedNode.clearanceStatus === "FITS"
                              ? "success"
                              : selectedNode.clearanceStatus === "CONFLICT"
                                ? "error"
                                : "warning"
                          }
                        >
                          {selectedNode.clearanceStatus}
                        </Badge>
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {selectedNode.brand} {selectedNode.modelName}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          SKU: {selectedNode.skuCode}
                        </p>
                      </div>

                      <div className="space-y-1 text-[11px]">
                        <p>
                          <strong>Model Source:</strong>{" "}
                          {selectedNode.representationMode === "PARAMETRIC_SCALED"
                            ? "Scaled Parametric Box (From Spec)"
                            : "Approximate Placeholder"}
                        </p>
                        <p>
                          <strong>Dimensions:</strong> {selectedNode.dimensionsMm.width} x{" "}
                          {selectedNode.dimensionsMm.height} x {selectedNode.dimensionsMm.depth} mm
                        </p>
                        <p>
                          <strong>Shop Availability:</strong> {selectedNode.shopAvailabilityLabel}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {selectedNode.keySpecs.map((s) => (
                          <Badge key={s} variant="primary">
                            {s}
                          </Badge>
                        ))}
                      </div>

                      {selectedNode.clearanceNotes.length > 0 ? (
                        <div className="space-y-1 rounded-lg bg-warning-bg/50 p-2 text-[11px] text-warning-fg">
                          {selectedNode.clearanceNotes.map((note) => (
                            <p key={note}>{note}</p>
                          ))}
                        </div>
                      ) : null}

                      <Button variant="outline" size="sm" asChild className="min-h-10 w-full">
                        <Link href={returnToBuilderHref}>Replace in 2D Builder</Link>
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Cabinet &amp; Build Limits</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5 text-xs text-muted-foreground">
              <p>
                <strong className="text-foreground">Chassis:</strong> {plan.cabinet.brand}{" "}
                {plan.cabinet.modelName}
              </p>
              <p>
                <strong className="text-foreground">Max GPU Length:</strong>{" "}
                {plan.cabinet.maxGpuLengthMm} mm
              </p>
              <p>
                <strong className="text-foreground">Max Cooler Height:</strong>{" "}
                {plan.cabinet.maxCpuCoolerHeightMm} mm
              </p>
              <p>
                <strong className="text-foreground">Recommended PSU:</strong>{" "}
                {plan.recommendedPsuWatts}W+ ({plan.estimatedLoadWatts}W est. load)
              </p>
              {plan.unvisualizedComponents.length > 0 ? (
                <div className="mt-2 border-t border-border pt-2">
                  <p className="font-semibold text-foreground">
                    External / Non-Chassis Items ({plan.unvisualizedComponents.length})
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px]">
                    {plan.unvisualizedComponents.map((u) => (
                      <li key={u.componentId}>
                        {u.brand} {u.modelName} ({u.categoryName})
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
