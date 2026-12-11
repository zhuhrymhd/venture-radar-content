/**
 * StatGrid: 2–4 stat tiles. 2 → one row of two; 3 → the first stat full width,
 * two below; 4 → 2×2. Each tile: big number (formatted from the structured stat
 * by lib/stats.ts), a short label under it (max 2 lines) and a small "as of /
 * source" tag (max 2 lines), with a thin divider on top.
 *
 * All figures share one font size (the largest that fits every tile), so tiles
 * read as equals. Labels and tags have fixed sizes; text that can't fit throws
 * a TextOverflowError naming it (shorten it, never work around the limit).
 */

import React, { useMemo } from "react";
import { useCurrentFrame } from "remotion";
import { useFontsLoaded } from "../brand/fonts";
import { fontFamilies, fontWeights, spacing } from "../brand/tokens";
import { entranceStyle, motion } from "../lib/motion";
import { formatStat, type StatValue } from "../lib/stats";
import { useContentWidth } from "./SafeArea";
import { sizes } from "./sizes";
import { fitLines, type FitResult } from "./text/fit";
import { LineText } from "./text/LineText";
import { themes, type BaseProps } from "./theme";

export type StatItem = StatValue & { label: string; tag: string };
export type StatGridProps = BaseProps & { items: StatItem[]; maxWidth?: number };

const GAP = spacing.lg;
const numberStyle = {
  fontFamily: fontFamilies.body,
  fontWeight: fontWeights.bold,
  letterSpacing: "-0.03em",
  fontVariantNumeric: "tabular-nums",
} as const;

/** Tile widths for n items in a content width: 3 → full + two halves. */
const tileWidths = (n: number, width: number) => {
  const half = (width - GAP) / 2;
  return n === 3 ? [width, half, half] : Array.from({ length: n }, () => half);
};

type Fitted = { number: string; label: FitResult; tag: FitResult };

export const StatGrid: React.FC<StatGridProps> = ({ items, maxWidth, theme = "light", delay = 0, static: isStatic }) => {
  const frame = useCurrentFrame();
  const contentWidth = useContentWidth();
  const loaded = useFontsLoaded();
  const roles = themes[theme];
  if (items.length < 2 || items.length > 4) throw new Error(`StatGrid needs 2–4 stats, got ${items.length}.`);
  const width = maxWidth ?? contentWidth;
  const widths = tileWidths(items.length, width);
  const key = JSON.stringify({ items, width });

  const fitted = useMemo(() => {
    if (!loaded) return null;
    const tiles: Fitted[] = items.map((s, i) => {
      const n = formatStat(s);
      return {
        number: n,
        label: fitLines({
          component: "StatGrid label",
          text: s.label,
          fontFamily: fontFamilies.body,
          fontWeight: fontWeights.medium,
          maxWidth: widths[i],
          maxLines: 2,
          maxSize: sizes.statLabel,
          minSize: sizes.statLabel,
          errorHint: `stat "${n}"`,
        }),
        tag: fitLines({
          component: "StatGrid tag",
          text: s.tag,
          fontFamily: fontFamilies.body,
          fontWeight: fontWeights.regular,
          maxWidth: widths[i],
          maxLines: 2,
          maxSize: sizes.caption,
          minSize: sizes.caption,
          errorHint: `stat "${n}"`,
        }),
      };
    });
    // One figure size for all tiles: the largest at which every figure fits its tile.
    const numberSize = Math.min(
      ...tiles.map(
        (t, i) =>
          fitLines({
            component: "StatGrid number",
            text: t.number,
            ...numberStyle,
            maxWidth: widths[i],
            maxLines: 1,
            maxSize: sizes.statNumber.max,
            minSize: sizes.statNumber.min,
          }).fontSize,
      ),
    );
    return { tiles, numberSize };
  }, [loaded, key]);
  if (!fitted) return null;

  return (
    <div style={{ display: "flex", flexWrap: "wrap", columnGap: GAP, rowGap: spacing.xl, width }}>
      {fitted.tiles.map((t, i) => {
        const d = delay + i * motion.stagger * 2;
        return (
          <div
            key={i}
            style={{
              width: widths[i],
              borderTop: `2px solid ${roles.divider}`,
              paddingTop: spacing.sm,
              display: "flex",
              flexDirection: "column",
              ...entranceStyle(frame, d, isStatic),
            }}
          >
            <div style={{ ...numberStyle, fontSize: fitted.numberSize, lineHeight: 0.86, color: roles.number, whiteSpace: "nowrap" }}>{t.number}</div>
            <div
              style={{
                marginTop: spacing.xs,
                fontFamily: fontFamilies.body,
                fontWeight: fontWeights.medium,
                fontSize: sizes.statLabel,
                lineHeight: 1.25,
                color: roles.text,
              }}
            >
              {t.label.lines.map((line, j) => (
                <div key={j} style={{ whiteSpace: "nowrap" }}>
                  <LineText words={line} />
                </div>
              ))}
            </div>
            <div
              style={{
                marginTop: spacing.xxs,
                fontFamily: fontFamilies.body,
                fontWeight: fontWeights.regular,
                fontSize: sizes.caption,
                lineHeight: 1.3,
                color: roles.muted,
              }}
            >
              {t.tag.lines.map((line, j) => (
                <div key={j} style={{ whiteSpace: "nowrap" }}>
                  <LineText words={line} />
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};
