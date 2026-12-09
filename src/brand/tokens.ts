/**
 * Tech & Venture Radar: brand tokens.
 *
 * Single source of truth for colours, typography, spacing, canvas sizes and
 * safe zones. Every component, template and format reads from here; never
 * hard-code a brand value elsewhere.
 *
 * ⚠️ Do not change these values unless explicitly asked (see AGENTS.md).
 *
 * This file is plain data (no font loading, no DOM access) so Node scripts in
 * scripts/ can import it safely. Font loading lives in ./fonts.ts.
 */

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------

export const colors = {
  /** Primary brand navy. */
  navy: "#1B448C",
  /** Accent: key phrases in headlines, highlight blocks. */
  turquoise: "#70CCDD",
  /** Main background for data slides. */
  white: "#FFFFFF",
  /** Dark hero slide background. TODO: to confirm with client. */
  deepNavy: "#0A1A3A",
  /** Body text on white. */
  ink: "#0F172A",
  /** Secondary text, captions, source lines. */
  muted: "#5B6478",
} as const;

/**
 * Restrained chart palette. Use in this order after navy and turquoise.
 * Muted tones chosen to sit quietly next to the two brand colours on white.
 */
export const chartColors = {
  primary: colors.navy,
  accent: colors.turquoise,
  slate: "#7B8DB0", // dusty blue-grey
  sage: "#6FA39A", // muted teal-green
  sand: "#C8B68E", // warm neutral
  stone: "#B4BAC6", // light grey (comparison, "rest of market")
} as const;

export const chartSeries: readonly string[] = [
  chartColors.primary,
  chartColors.accent,
  chartColors.slate,
  chartColors.sage,
  chartColors.sand,
  chartColors.stone,
];

// ---------------------------------------------------------------------------
// Typography
// ---------------------------------------------------------------------------

/**
 * CSS font-family names registered by fonts.ts (from local files).
 * "Source Serif 4" is registered as "Source Serif Four" because a family name
 * with a bare number is fragile in CSS/FontFace parsing.
 */
export const fontFamilies = {
  /** Headlines: Source Serif 4. */
  headline: "Source Serif Four",
  /** Body, labels, numbers: Inter. */
  body: "Inter",
} as const;

export const fontStacks = {
  headline: `"${fontFamilies.headline}", Georgia, "Times New Roman", serif`,
  body: `"${fontFamilies.body}", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif`,
} as const;

export const fontWeights = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
} as const;

/**
 * Type scale for a 1080px-wide canvas (px). Ranges give the min/max a
 * template may use; pick the largest size that fits the copy.
 */
export const typeScale = {
  headline: {
    min: 88,
    max: 110,
    family: fontStacks.headline,
    weight: fontWeights.bold,
    lineHeight: 1.05,
    letterSpacing: "-0.01em",
  },
  subhead: {
    size: 44,
    family: fontStacks.body,
    weight: fontWeights.medium,
    lineHeight: 1.2,
    letterSpacing: "0em",
  },
  body: {
    min: 38,
    max: 42,
    family: fontStacks.body,
    weight: fontWeights.regular,
    lineHeight: 1.35,
    letterSpacing: "0em",
  },
  label: {
    size: 26,
    family: fontStacks.body,
    weight: fontWeights.semibold,
    lineHeight: 1.2,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
  },
} as const;

// ---------------------------------------------------------------------------
// Spacing (8px base grid)
// ---------------------------------------------------------------------------

export const spacing = {
  xxs: 8,
  xs: 16,
  sm: 24,
  md: 32,
  lg: 48,
  xl: 64,
  xxl: 96,
  xxxl: 128,
} as const;

// ---------------------------------------------------------------------------
// Canvas sizes
// ---------------------------------------------------------------------------

export const FPS = 30;

/**
 * Output canvases. Only `carousel` is built in phase 1.
 * `reel` is defined for later; static posts will reuse the carousel size
 * (rendered as stills) when they are added.
 */
export const canvas = {
  /** Instagram video carousel, 4:5. */
  carousel: { width: 1080, height: 1350, fps: FPS },
  /** Instagram reel, 9:16. Defined, not used yet. */
  reel: { width: 1080, height: 1920, fps: FPS },
} as const;

export type CanvasName = keyof typeof canvas;

// ---------------------------------------------------------------------------
// Safe zones (px from each edge; keep all text inside)
// ---------------------------------------------------------------------------

export const safeZones = {
  carousel: { top: 64, right: 64, bottom: 64, left: 64 },
  /** Reel: Instagram UI covers top and bottom. Defined, not used yet. */
  reel: { top: 250, right: 64, bottom: 250, left: 64 },
} as const satisfies Record<CanvasName, { top: number; right: number; bottom: number; left: number }>;

// ---------------------------------------------------------------------------
// Aggregate export
// ---------------------------------------------------------------------------

export const tokens = {
  colors,
  chartColors,
  chartSeries,
  fontFamilies,
  fontStacks,
  fontWeights,
  typeScale,
  spacing,
  canvas,
  safeZones,
  FPS,
} as const;

export default tokens;
