"use client";

import gsap from "gsap";
import { useEffect, useRef, type ReactNode } from "react";
import { mountResponsiveMotionScope } from "@/lib/motion/gsap-config";
import {
  MOTION_DISTANCE,
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_SCROLL,
  MOTION_STAGGER,
} from "@/lib/motion/motion-tokens";

export function HomeMotionOrchestrator({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    return mountResponsiveMotionScope(root, ({ isDesktopOrTablet }) => {
      // 1. Hero Entrance (keeps contrast & LCP immediate at opacity: 1)
      const heroItems = gsap.utils.toArray<HTMLElement>("[data-motion='hero-item']", root);
      if (heroItems.length > 0) {
        gsap.from(heroItems, {
          y: isDesktopOrTablet ? MOTION_DISTANCE.heroY : 10,
          duration: isDesktopOrTablet ? MOTION_DURATION.heroEnter : 0.45,
          stagger: isDesktopOrTablet ? MOTION_STAGGER.heroItems : 0.06,
          ease: MOTION_EASE.entrance,
          clearProps: "transform",
        });
      }

      // 2. Subtle Desktop Hero Ambient Glow Pulse
      if (isDesktopOrTablet) {
        const glowEl = root.querySelector<HTMLElement>("[data-motion='hero-glow']");
        if (glowEl) {
          gsap.to(glowEl, {
            scale: 1.06,
            opacity: 0.85,
            duration: MOTION_DURATION.glowFloat,
            ease: MOTION_EASE.float,
            yoyo: true,
            repeat: -1,
          });
        }
      }

      // 3. Workload Cards ScrollTrigger Reveal (transform/scale preserve full WCAG contrast at all scroll positions)
      const workloadSection = root.querySelector<HTMLElement>(
        "[data-home-section='workload-explorer']",
      );
      const workloadCards = gsap.utils.toArray<HTMLElement>("[data-motion='workload-card']", root);
      if (workloadSection && workloadCards.length > 0) {
        gsap.from(workloadCards, {
          y: isDesktopOrTablet ? MOTION_DISTANCE.sectionY : MOTION_DISTANCE.mobileY,
          scale: isDesktopOrTablet ? 0.97 : 0.985,
          duration: MOTION_DURATION.cardReveal,
          stagger: isDesktopOrTablet ? MOTION_STAGGER.gridCards : 0.04,
          ease: MOTION_EASE.entrance,
          clearProps: "transform",
          scrollTrigger: {
            trigger: workloadSection,
            start: MOTION_SCROLL.start,
            once: true,
          },
        });
      }

      // 4. Shop Trust Columns Reveal
      const trustSection = root.querySelector<HTMLElement>("[data-home-section='shop-trust']");
      const trustCols = gsap.utils.toArray<HTMLElement>("[data-motion='trust-stage']", root);
      if (trustSection && trustCols.length > 0) {
        gsap.from(trustCols, {
          y: isDesktopOrTablet ? MOTION_DISTANCE.sectionY : MOTION_DISTANCE.mobileY,
          duration: MOTION_DURATION.sectionReveal,
          stagger: isDesktopOrTablet ? MOTION_STAGGER.workflowSteps : 0.04,
          ease: MOTION_EASE.entrance,
          clearProps: "transform",
          scrollTrigger: {
            trigger: trustSection,
            start: MOTION_SCROLL.start,
            once: true,
          },
        });
      }

      // 5. 3D Showcase Columns Coordinated Entrance
      const visualizerSection = root.querySelector<HTMLElement>(
        "[data-home-section='visualizer-showcase']",
      );
      const visualizerCols = gsap.utils.toArray<HTMLElement>(
        "[data-motion='visualizer-col']",
        root,
      );
      if (visualizerSection && visualizerCols.length > 0) {
        gsap.from(visualizerCols, {
          y: isDesktopOrTablet ? MOTION_DISTANCE.sectionY : MOTION_DISTANCE.mobileY,
          duration: MOTION_DURATION.sectionReveal,
          stagger: 0.12,
          ease: MOTION_EASE.entrance,
          clearProps: "transform",
          scrollTrigger: {
            trigger: visualizerSection,
            start: MOTION_SCROLL.start,
            once: true,
          },
        });
      }

      // 6. How It Works & FAQ Coordinated Stage Entrances (preserves accordion state & full AA contrast)
      for (const selector of [
        "[data-home-section='how-it-works']",
        "[data-home-section='faq']",
      ] as const) {
        const sec = root.querySelector<HTMLElement>(selector);
        const targets = sec
          ? gsap.utils.toArray<HTMLElement>("[data-motion='section-panel']", sec)
          : [];
        if (sec && targets.length > 0) {
          gsap.from(targets, {
            y: isDesktopOrTablet ? 20 : 10,
            duration: MOTION_DURATION.sectionReveal,
            stagger: 0.1,
            ease: MOTION_EASE.entrance,
            clearProps: "transform",
            scrollTrigger: {
              trigger: sec,
              start: MOTION_SCROLL.start,
              once: true,
            },
          });
        }
      }
    });
  }, []);

  return (
    <div ref={rootRef} id="home-story-root" className="w-full overflow-x-clip">
      {children}
    </div>
  );
}
