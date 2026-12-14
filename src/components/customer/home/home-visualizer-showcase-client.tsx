"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Box,
  ChevronLeft,
  ChevronRight,
  Eye,
  Layers,
  Play,
  Power,
  RotateCcw,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Pc2DFallback } from "@/components/three/pc-2d-fallback";
import type { Pc3DCanvasHandle } from "@/components/three/pc-3d-canvas";
import { detectThreeDeviceProfile, type ThreeDeviceProfile } from "@/lib/three/asset-pipeline";
import type { ThreeViewMode } from "@/lib/three/coordinate-system";
import { buildShowcaseAssemblyPlan, SHOWCASE_CHAPTERS } from "@/lib/three/showcase-assembly";
import { cn } from "@/lib/utils";

const LazyShowcaseCanvas = dynamic(
  () => import("@/components/three/pc-3d-canvas").then((m) => m.Pc3DCanvas),
  { ssr: false },
);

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

function getClientSnapshot() {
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

function getServerSnapshot() {
  return SSR_DEVICE_SNAPSHOT;
}

type ShowcaseStageMode = "IDLE" | "LOADING" | "ACTIVE" | "ERROR";

export function HomeVisualizerShowcaseClient() {
  const [stageMode, setStageMode] = useState<ShowcaseStageMode>("IDLE");
  const [loadProgress, setLoadProgress] = useState(0);
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(-1);
  const [viewMode, setViewMode] = useState<ThreeViewMode>("OPEN_SIDE");
  const [force2DFallback, setForce2DFallback] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [wheelUnlocked, setWheelUnlocked] = useState(false);
  const [hasManualOrbit, setHasManualOrbit] = useState(false);

  const deviceInfo = useSyncExternalStore(subscribeNoop, getClientSnapshot, getServerSnapshot);
  const canvasControlRef = useRef<Pc3DCanvasHandle | null>(null);
  const progressTimerRef = useRef<number | null>(null);
  const stageRootRef = useRef<HTMLDivElement | null>(null);

  const plan = useMemo(() => buildShowcaseAssemblyPlan(), []);

  const activeChapter =
    activeChapterIdx >= 0 ? (SHOWCASE_CHAPTERS[activeChapterIdx] ?? null) : null;
  const selectedComponentId = activeChapter?.targetComponentId ?? null;
  const effective2D = force2DFallback || !deviceInfo.ready || Boolean(webglError);

  useEffect(() => {
    return () => {
      if (progressTimerRef.current !== null) {
        window.clearInterval(progressTimerRef.current);
      }
    };
  }, []);

  function prefetchThreeChunk() {
    void import("@/components/three/pc-3d-canvas").catch(() => undefined);
  }

  function launchShowcase(initialChapterIndex = activeChapterIdx) {
    if (progressTimerRef.current !== null) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }

    if (initialChapterIndex !== activeChapterIdx) {
      setActiveChapterIdx(initialChapterIndex);
    }

    if (stageMode === "ACTIVE") return;

    setWebglError(null);
    setStageMode("LOADING");
    setLoadProgress(15);

    const startTime = performance.now();
    progressTimerRef.current = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const pct = Math.min(96, Math.round(15 + (elapsed / 320) * 80));
      setLoadProgress(pct);
    }, 30);

    import("@/components/three/pc-3d-canvas")
      .then(() => {
        if (progressTimerRef.current !== null) {
          window.clearInterval(progressTimerRef.current);
          progressTimerRef.current = null;
        }
        setLoadProgress(100);
        setStageMode("ACTIVE");
      })
      .catch(() => {
        if (progressTimerRef.current !== null) {
          window.clearInterval(progressTimerRef.current);
          progressTimerRef.current = null;
        }
        setWebglError("Interactive 3D assets could not load cleanly on this network.");
        setStageMode("ERROR");
      });
  }

  function selectChapter(index: number) {
    setHasManualOrbit(false);
    setActiveChapterIdx(index);
    if (stageMode === "IDLE" || stageMode === "ERROR") {
      launchShowcase(index);
    }
  }

  function handleResetCamera() {
    setActiveChapterIdx(-1);
    setHasManualOrbit(false);
    canvasControlRef.current?.resetCamera();
  }

  function handlePowerOff() {
    setStageMode("IDLE");
    setLoadProgress(0);
    setWheelUnlocked(false);
    setHasManualOrbit(false);
    setActiveChapterIdx(-1);
    setForce2DFallback(false);
  }

  function stepChapter(direction: -1 | 1) {
    const count = SHOWCASE_CHAPTERS.length;
    const nextIdx =
      activeChapterIdx < 0
        ? direction === 1
          ? 0
          : count - 1
        : (activeChapterIdx + direction + count) % count;
    selectChapter(nextIdx);
  }

  function handleStageKeyDown(ev: React.KeyboardEvent<HTMLDivElement>) {
    if (ev.key === "ArrowRight") {
      ev.preventDefault();
      stepChapter(1);
    } else if (ev.key === "ArrowLeft") {
      ev.preventDefault();
      stepChapter(-1);
    } else if (ev.key === "Escape" && stageMode === "ACTIVE") {
      ev.preventDefault();
      handleResetCamera();
    }
  }

  const liveAnnouncement = activeChapter
    ? `Focused on Chapter ${activeChapter.number}: ${activeChapter.label}`
    : stageMode === "ACTIVE"
      ? "Interactive 3D showcase active: full PC chassis overview"
      : "Interactive 3D preview ready to launch";

  return (
    <div
      ref={stageRootRef}
      onKeyDown={handleStageKeyDown}
      className="mt-10 grid items-center gap-8 lg:mt-12 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] lg:gap-12"
    >
      <p className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </p>

      {/* Left Interactive 3D Mount Boundary */}
      <div
        data-motion="visualizer-col"
        data-phase5-3d-slot="homepage-showcase"
        className={cn(
          "bmr-dark-frame-shadow relative flex w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-obsidian-panel",
          stageMode === "ACTIVE"
            ? "min-h-[480px] sm:min-h-[540px] lg:aspect-square lg:max-h-[560px]"
            : "aspect-square max-h-[560px]",
        )}
      >
        {stageMode === "IDLE" ? (
          <div className="relative flex h-full w-full flex-col items-center justify-center p-6 text-center sm:p-10">
            <div
              aria-hidden="true"
              className="nk-halftone pointer-events-none absolute inset-0 opacity-35"
            />
            <div
              aria-hidden="true"
              className="bmr-ember-core-glow pointer-events-none absolute inset-0"
            />

            <button
              type="button"
              data-testid="showcase-3d-launch"
              onMouseEnter={prefetchThreeChunk}
              onFocus={prefetchThreeChunk}
              onClick={() => launchShowcase(activeChapterIdx)}
              className="group relative z-10 flex flex-col items-center gap-4 rounded-2xl p-4 focus-visible:outline-2 focus-visible:outline-ember-bright"
            >
              <span className="bmr-orb-glow flex h-36 w-36 flex-col items-center justify-center rounded-full border-2 border-ember-soft bg-ember text-white transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 sm:h-44 sm:w-44">
                <Play className="h-7 w-7 fill-current" aria-hidden="true" />
                <span className="mt-2 font-display text-sm font-semibold tracking-wide">
                  Power On 3D Build
                </span>
              </span>

              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/60 px-4 py-1.5 text-xs font-medium text-frost">
                <Box className="h-3.5 w-3.5 text-ember-soft" aria-hidden="true" />
                Interactive 3D &middot; Press Play to Explore
              </span>
            </button>

            <p className="relative z-10 mt-3 max-w-sm text-xs leading-relaxed text-frost-muted">
              Loads only on demand so initial page render stays lightweight. Drag to orbit or select
              any part on the right to inspect.
            </p>
          </div>
        ) : stageMode === "LOADING" ? (
          <div
            data-testid="showcase-3d-loading"
            className="relative flex h-full w-full flex-col items-center justify-center gap-4 p-6 text-center"
          >
            <div
              aria-hidden="true"
              className="bmr-ember-core-glow pointer-events-none absolute inset-0"
            />
            <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-2 border-white/15 bg-obsidian">
              <span className="font-mono text-base font-semibold text-ember-soft tabular-nums">
                {loadProgress}%
              </span>
            </div>
            <p className="relative z-10 font-mono text-xs text-frost">
              Initializing Parametric 3D Stage
            </p>
          </div>
        ) : stageMode === "ERROR" ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-6 text-center">
            <AlertTriangle className="h-9 w-9 text-ember-soft" aria-hidden="true" />
            <p className="max-w-sm text-sm font-medium text-frost">
              {webglError ?? "Unable to render interactive 3D showcase."}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => launchShowcase(activeChapterIdx)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ember px-5 text-sm font-semibold text-white hover:bg-ember-hover"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry 3D Stage</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setWebglError(null);
                  setForce2DFallback(true);
                  setStageMode("ACTIVE");
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 bg-obsidian-surface px-5 text-sm font-medium text-frost hover:bg-obsidian-elevated"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>Use 2D Schematic</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="relative flex h-full w-full flex-col justify-between">
            {/* Top Status HUD */}
            <div className="pointer-events-none relative z-20 flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
              <span className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-obsidian/85 px-3 py-1 text-xs font-medium text-frost backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-ember-bright" aria-hidden="true" />
                {activeChapter
                  ? `${activeChapter.number} · ${activeChapter.label}`
                  : "Parametric 3D Overview"}
              </span>

              {!effective2D ? (
                <span className="rounded-full border border-white/10 bg-obsidian/80 px-3 py-1 text-xs text-frost-muted backdrop-blur-sm">
                  {wheelUnlocked ? "Scroll zoom active" : "Drag to rotate · Click canvas to zoom"}
                </span>
              ) : null}
            </div>

            {/* Active WebGL Canvas or Accessible 2D Schematic */}
            <div className="relative h-[280px] min-h-[280px] w-full flex-1 px-2 pb-2 sm:h-[340px] lg:h-auto lg:min-h-0">
              {effective2D ? (
                <div className="h-full overflow-y-auto rounded-xl bg-obsidian p-2">
                  <Pc2DFallback
                    plan={plan}
                    fallbackReason={
                      webglError ??
                      deviceInfo.reason ??
                      "Interactive 2D architectural schematic mode active."
                    }
                    selectedComponentId={selectedComponentId}
                    onSelectComponent={(compId) => {
                      const matched = SHOWCASE_CHAPTERS.find((c) => c.targetComponentId === compId);
                      if (matched) {
                        const idx = SHOWCASE_CHAPTERS.indexOf(matched);
                        setActiveChapterIdx(idx);
                      }
                    }}
                  />
                </div>
              ) : (
                <LazyShowcaseCanvas
                  plan={plan}
                  viewMode={viewMode}
                  selectedComponentId={selectedComponentId}
                  deviceProfile={deviceInfo.profile}
                  canvasControlRef={canvasControlRef}
                  accentTheme="ember"
                  interactiveWheelGuard
                  glassFadeOverride={Boolean(activeChapter?.glassFade)}
                  focusSelectedCamera={activeChapterIdx >= 0}
                  onWheelUnlockChange={setWheelUnlocked}
                  onUserCameraInteract={() => setHasManualOrbit(true)}
                  onSelectComponent={(compId) => {
                    const idx = SHOWCASE_CHAPTERS.findIndex((c) => c.targetComponentId === compId);
                    if (idx >= 0) {
                      setActiveChapterIdx(idx);
                    }
                  }}
                  onWebGLFailure={(reason) => {
                    setWebglError(reason);
                    setForce2DFallback(true);
                  }}
                  className="h-full min-h-[270px] w-full rounded-xl bg-obsidian"
                />
              )}
            </div>

            {/* Bottom Action Bar */}
            <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-obsidian/95 px-3 py-2.5 sm:px-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {!effective2D ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setViewMode((prev) => (prev === "EXPLODED" ? "OPEN_SIDE" : "EXPLODED"))
                      }
                      aria-pressed={viewMode === "EXPLODED"}
                      className={cn(
                        "inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors motion-reduce:transition-none",
                        viewMode === "EXPLODED"
                          ? "border-ember-bright bg-ember text-white"
                          : "border-white/15 bg-obsidian-surface text-frost hover:border-ember-bright/60",
                      )}
                    >
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{viewMode === "EXPLODED" ? "Assembled" : "Exploded"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResetCamera}
                      disabled={!hasManualOrbit && activeChapterIdx < 0}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-white/15 bg-obsidian-surface px-3 text-xs font-medium text-frost transition-colors hover:border-ember-bright/60 disabled:opacity-45 motion-reduce:transition-none"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset View</span>
                    </button>
                  </>
                ) : null}

                <button
                  type="button"
                  onClick={() => setForce2DFallback((prev) => !prev)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-white/15 bg-obsidian-surface px-3 text-xs font-medium text-frost transition-colors hover:border-ember-bright/60 motion-reduce:transition-none"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{effective2D ? "3D View" : "2D Schematic"}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous component chapter"
                  onClick={() => stepChapter(-1)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-white/15 bg-obsidian-surface text-frost hover:border-ember-bright/60"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next component chapter"
                  onClick={() => stepChapter(1)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-white/15 bg-obsidian-surface text-frost hover:border-ember-bright/60"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Power off 3D preview"
                  onClick={handlePowerOff}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-white/15 bg-obsidian-surface text-frost-muted hover:border-ember-bright/60 hover:text-white"
                >
                  <Power className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Interactive Hardware Chapters + Full Visualizer Links */}
      <div data-motion="visualizer-col" className="space-y-4">
        <div
          role="list"
          aria-label="Interactive build hardware layers"
          className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-obsidian-panel"
        >
          {SHOWCASE_CHAPTERS.map((chapter, index) => {
            const isSelected = activeChapterIdx === index;

            return (
              <div
                key={chapter.id}
                role="listitem"
                className={cn(
                  "border-l-2 transition-colors motion-reduce:transition-none",
                  isSelected
                    ? "border-l-ember-bright bg-obsidian-surface/80"
                    : "border-l-transparent",
                )}
              >
                <button
                  type="button"
                  aria-expanded={isSelected}
                  onMouseEnter={prefetchThreeChunk}
                  onFocus={prefetchThreeChunk}
                  onClick={() => selectChapter(isSelected ? -1 : index)}
                  className="flex min-h-[68px] w-full items-start gap-4 p-4 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-ember-bright motion-reduce:transition-none sm:p-5"
                >
                  <span
                    className={cn(
                      "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-colors motion-reduce:transition-none",
                      isSelected
                        ? "border-ember-bright bg-ember text-white"
                        : "border-white/15 bg-white/[0.04] text-ember-soft",
                    )}
                  >
                    {chapter.number}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="font-display text-base font-semibold text-frost sm:text-lg">
                      {chapter.label}
                    </h3>
                    <p className="text-sm leading-relaxed text-frost-muted">{chapter.summary}</p>
                    {isSelected ? (
                      <ul className="mt-2.5 space-y-1 border-t border-white/10 pt-2.5 text-xs text-frost-subtle">
                        {chapter.detailPoints.map((pt) => (
                          <li key={pt}>&bull; {pt}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/visualizer"
            className="nk-cut nk-cut-sm inline-flex min-h-11 items-center gap-2 bg-ember px-6 text-sm font-semibold text-white transition-colors hover:bg-ember-hover motion-reduce:transition-none"
          >
            <span>Open 3D Build Visualizer</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/builder"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-obsidian-panel px-5 text-sm font-medium text-frost transition-colors hover:border-ember-bright/70 motion-reduce:transition-none"
          >
            <span>Configure Hardware</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
