/**
 * Component sizes that are not in the type scale, all DERIVED from tokens.ts
 * so the brand stays in one place. Change the type scale, and these follow.
 */

import { spacing, typeScale } from "../brand/tokens";

export const sizes = {
  /** BigNumber figure: up to 2× the headline max, never below headline min. */
  bigNumber: { max: typeScale.headline.max * 2, min: typeScale.headline.min },
  /** StatGrid tile figure: up to 1.3× the headline max; all tiles share the largest size that fits. */
  statNumber: { max: Math.round(typeScale.headline.max * 1.3), min: Math.round(typeScale.headline.min * 0.7) },
  /** StatGrid tile label (2 lines max). */
  statLabel: Math.round(typeScale.body.min * 0.9),
  /** Small text: source lines, descriptors, swipe hint. */
  caption: typeScale.label.size,
  /** Logo placeholder wordmark + subline. */
  logoWordmark: typeScale.label.size,
  logoSubline: Math.round(typeScale.label.size * 0.62),
  /** RankList rank numbers. */
  rankNumber: typeScale.subhead.size,
  /** FactRows label column width. */
  factLabelColumn: 300,
  /** HighlightBlock padding, in em of its font size. */
  blockPadX: 0.2,
  blockPadY: 0.06,
  /** Vertical gap between stacked blocks / rows. */
  rowPadY: spacing.sm,
} as const;
