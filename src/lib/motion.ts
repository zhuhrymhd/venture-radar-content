/**
 * All animation timing in one place. Tune here, never inside components.
 * Values are in frames at 30fps unless noted.
 *
 * Style: editorial and calm. Fade + small rise, ease-out, no bounce/overshoot.
 */

import { Easing, interpolate } from "remotion";

export const motion = {
  /** Vertical rise of an entering element, px. */
  rise: 20,
  /** Duration of one element's entrance. */
  duration: 18,
  /** Delay between consecutive lines/rows. */
  stagger: 4,
  /** Budget: a slide's entrances should finish within this (1.2s). */
  entranceBudget: 36,
  /** Ease-out, no overshoot. */
  easing: Easing.bezier(0.22, 1, 0.36, 1),
  highlight: {
    /** Block wipes in left → right. */
    wipe: 12,
    /** Text appears after the wipe starts. */
    textDelay: 7,
    textDuration: 7,
  },
  /** BigNumber count-up length (< 1s). */
  countUp: 24,
  /** SwipeHint arrow nudge. */
  nudge: { amplitude: 6, period: 50 },
} as const;

/** Progress 0 → 1 of an animation starting at `delay`, over `duration` frames. */
export const progress = (frame: number, delay: number, duration: number = motion.duration): number =>
  interpolate(frame - delay, [0, Math.max(1, duration)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: motion.easing,
  });

/** Style for the standard entrance (fade + rise). `isStatic` returns the final state. */
export const entranceStyle = (
  frame: number,
  delay: number,
  isStatic = false,
): { opacity: number; transform: string } => {
  if (isStatic) return { opacity: 1, transform: "none" };
  const t = progress(frame, delay);
  return { opacity: t, transform: `translateY(${((1 - t) * motion.rise).toFixed(2)}px)` };
};
