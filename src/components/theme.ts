/**
 * Theme roles for components. Every colour is a brand token or a token at
 * reduced opacity. Components ask for a role ("muted", "accent"), never a hex.
 *
 * Note on the light theme accent: turquoise text on white has too little
 * contrast (~1.9:1), so [[accent]] text on light slides uses navy. Turquoise
 * still appears on light slides as blocks (HighlightBlock) and chart fills.
 */

import { colors } from "../brand/tokens";
import { rgba } from "../lib/color";

export type Theme = "dark" | "light";

export type ThemeRoles = {
  /** Main text (headlines, values). */
  text: string;
  /** Body copy. */
  body: string;
  /** Secondary text: sources, descriptors. */
  muted: string;
  /** [[accent]] phrases. */
  accent: string;
  /** Kicker labels. */
  label: string;
  /** Big figures. */
  number: string;
  /** Rank numbers, small markers. */
  marker: string;
  /** Thin dividers. */
  divider: string;
  chipText: string;
  chipBorder: string;
  chipFill: string;
  /** HighlightBlock (same on both themes). */
  blockFill: string;
  blockText: string;
};

export const themes: Record<Theme, ThemeRoles> = {
  dark: {
    text: colors.white,
    body: rgba(colors.white, 0.88),
    muted: rgba(colors.white, 0.6),
    accent: colors.turquoise,
    label: colors.turquoise,
    number: colors.white,
    marker: colors.turquoise,
    divider: rgba(colors.white, 0.2),
    chipText: colors.turquoise,
    chipBorder: rgba(colors.turquoise, 0.55),
    chipFill: rgba(colors.turquoise, 0.08),
    blockFill: colors.turquoise,
    blockText: colors.deepNavy,
  },
  light: {
    text: colors.ink,
    body: colors.ink,
    muted: colors.muted,
    accent: colors.navy,
    label: colors.navy,
    number: colors.navy,
    marker: colors.navy,
    divider: rgba(colors.muted, 0.28),
    chipText: colors.navy,
    chipBorder: rgba(colors.navy, 0.35),
    chipFill: rgba(colors.navy, 0.05),
    blockFill: colors.turquoise,
    blockText: colors.deepNavy,
  },
};

/** Props shared by every component. */
export type BaseProps = {
  /** "dark" on the video background, "light" on white data slides. Default "dark". */
  theme?: Theme;
  /** Entrance delay in frames (relative to the slide start). */
  delay?: number;
  /** Render the final state with no animation (static posts). */
  static?: boolean;
};
