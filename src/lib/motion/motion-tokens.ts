/**
 * BuildMyRig Phase 5 Motion Design Tokens
 * Grounded in NukePC REA motion timings (05_interactions/ANIMATION_INVENTORY.md)
 * paired with BuildMyRig WCAG reduced-motion & LCP performance requirements.
 */

export const MOTION_EASE = {
  entrance: "power3.out",
  ui: "power2.out",
  float: "sine.inOut",
} as const;

export const MOTION_DURATION = {
  heroEnter: 0.65,
  sectionReveal: 0.65,
  cardReveal: 0.55,
  micro: 0.22,
  glowFloat: 5.5,
} as const;

export const MOTION_STAGGER = {
  heroItems: 0.1,
  gridCards: 0.08,
  workflowSteps: 0.07,
} as const;

export const MOTION_DISTANCE = {
  heroY: 16,
  sectionY: 22,
  mobileY: 12,
} as const;

export const MOTION_SCROLL = {
  start: "top 86%",
} as const;
