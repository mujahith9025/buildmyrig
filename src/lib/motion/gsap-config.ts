"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

let pluginRegistered = false;

export function ensureGsapRegistered(): void {
  if (typeof window === "undefined" || pluginRegistered) return;
  gsap.registerPlugin(ScrollTrigger);
  pluginRegistered = true;
}

export interface MotionMediaContext {
  isDesktopOrTablet: boolean;
}

/**
 * Mounts a scoped GSAP MatchMedia + Context animation lifecycle on `scopeEl`.
 * Under `prefers-reduced-motion: reduce`, skips entrance/scroll/loop animations cleanly.
 * Automatically reverts all timelines and ScrollTriggers on unmount or re-init.
 */
export function mountResponsiveMotionScope(
  scopeEl: HTMLElement,
  setupMotion: (ctx: MotionMediaContext) => void,
): () => void {
  ensureGsapRegistered();

  const mm = gsap.matchMedia();

  mm.add(
    {
      reduceMotion: "(prefers-reduced-motion: reduce)",
      fullDesktop: "(prefers-reduced-motion: no-preference) and (min-width: 768px)",
      compactMobile: "(prefers-reduced-motion: no-preference) and (max-width: 767px)",
    },
    (context) => {
      const conditions = context.conditions ?? {};
      if (conditions.reduceMotion) {
        return;
      }

      const ctx = gsap.context(() => {
        setupMotion({
          isDesktopOrTablet: Boolean(conditions.fullDesktop),
        });
      }, scopeEl);

      return () => {
        ctx.revert();
      };
    },
  );

  return () => {
    mm.revert();
  };
}
