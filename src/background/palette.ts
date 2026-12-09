import { colors } from "../brand/tokens";

/**
 * Colours used by the background engine.
 *
 * `base`, `primary` and `glowField` come straight from the brand tokens.
 * `edge` (near-black navy), `secondary` (lighter cyan) and `highlight`
 * (near-white cyan for hot node cores) are background-only shades derived from
 * them. They are NOT brand tokens; don't use them for text or layout.
 */
export type BackgroundPalette = {
  /** Centre of the background gradient. */
  base: string;
  /** Outer edge of the background gradient. */
  edge: string;
  /** Faint wide glow behind the dense area. */
  glowField: string;
  /** Main line/node colour. */
  primary: string;
  /** Lighter cyan for a share of nodes and lines. */
  secondary: string;
  /** Hot core of the brightest nodes. */
  highlight: string;
};

export const defaultBackgroundPalette: BackgroundPalette = {
  base: colors.deepNavy,
  edge: "#030A18",
  glowField: colors.navy,
  primary: colors.turquoise,
  secondary: "#A9E8F2",
  highlight: "#E8FBFE",
};
