/**
 * Headline: big serif headline (Source Serif 4 bold).
 *
 * - [[accent]] markup colours the key phrase (turquoise on dark, navy on light).
 * - Auto-fit: largest size from the token max down to the token min at which
 *   the text fits in `maxLines` (default 4). If it can't fit at the min size,
 *   it throws an error naming the text: shorten it, don't ship overflow.
 * - Optional `highlight`: a HighlightBlock line under the headline, same size.
 * - Lines enter one by one (fade + rise, staggered).
 */

import React from "react";
import { useCurrentFrame } from "remotion";
import { typeScale } from "../brand/tokens";
import { entranceStyle, motion } from "../lib/motion";
import { HighlightBlock, HighlightLines, type HighlightSize } from "./HighlightBlock";
import { useContentWidth } from "./SafeArea";
import { sizes } from "./sizes";
import { toWords } from "./text/accent";
import { wrapAt, type FitSpec } from "./text/fit";
import { LineText } from "./text/LineText";
import { useFit } from "./text/useFit";
import { themes, type BaseProps } from "./theme";

export type HeadlineProps = BaseProps & {
  /** Headline text. Wrap the key phrase in [[double brackets]]. */
  text: string;
  /** Default: full content width inside the safe zone. */
  maxWidth?: number;
  /** Default 4. */
  maxLines?: number;
  /** Optional phrase on a turquoise block under the headline (1 line). */
  highlight?: string;
  /** Highlight size: "subhead" (default, 44px) or "headline" (same size as the headline). */
  highlightSize?: HighlightSize;
  /** Override the size range (defaults: type scale headline min/max). */
  maxSize?: number;
  minSize?: number;
};

export const Headline: React.FC<HeadlineProps> = ({
  text,
  maxWidth,
  maxLines = 4,
  highlight,
  highlightSize = "subhead",
  maxSize,
  minSize,
  theme = "dark",
  delay = 0,
  static: isStatic,
}) => {
  const frame = useCurrentFrame();
  const contentWidth = useContentWidth();
  const h = typeScale.headline;
  const width = maxWidth ?? contentWidth;
  const roles = themes[theme];

  const base: Omit<FitSpec, "text" | "maxWidth" | "maxLines"> = {
    component: "Headline",
    fontFamily: h.family,
    fontWeight: h.weight,
    letterSpacing: h.letterSpacing,
    maxSize: maxSize ?? h.max,
    minSize: minSize ?? h.min,
  };
  const sameSize = Boolean(highlight) && highlightSize === "headline";
  const highlightWords = sameSize ? toWords(highlight!) : null;
  const highlightWidth = (size: number) => (width - 2 * sizes.blockPadX * size) * 0.98;

  const fit = useFit(
    {
      ...base,
      text,
      maxWidth: width,
      maxLines,
      alsoFits: highlightWords
        ? (size) => {
            const l = wrapAt({ ...base, text: highlight!, maxWidth: width, maxLines: 1 }, highlightWords, size, highlightWidth(size));
            return l !== null && l.length === 1;
          }
        : undefined,
      errorHint: sameSize ? `together with the highlight "${highlight}" on one line` : undefined,
    },
    [highlight, highlightSize],
  );
  if (!fit) return null;

  const highlightLines = highlightWords
    ? wrapAt({ ...base, text: highlight!, maxWidth: width, maxLines: 1 }, highlightWords, fit.fontSize, highlightWidth(fit.fontSize))!
    : null;

  return (
    <div style={{ maxWidth: width }}>
      <div
        style={{
          fontFamily: h.family,
          fontWeight: h.weight,
          fontSize: fit.fontSize,
          lineHeight: h.lineHeight,
          letterSpacing: h.letterSpacing,
          color: roles.text,
        }}
      >
        {fit.lines.map((line, i) => (
          <div key={i} style={{ whiteSpace: "nowrap", ...entranceStyle(frame, delay + i * motion.stagger, isStatic) }}>
            <LineText words={line} accentColor={roles.accent} />
          </div>
        ))}
      </div>
      {highlightLines ? (
        <div style={{ marginTop: fit.fontSize * 0.14 }}>
          <HighlightLines
            lines={highlightLines}
            fontSize={fit.fontSize}
            delay={delay + fit.lines.length * motion.stagger}
            isStatic={isStatic}
            theme={theme}
            size="headline"
          />
        </div>
      ) : highlight ? (
        <div style={{ marginTop: fit.fontSize * 0.3 }}>
          <HighlightBlock
            text={highlight}
            size="subhead"
            maxWidth={width}
            delay={delay + fit.lines.length * motion.stagger}
            static={isStatic}
            theme={theme}
          />
        </div>
      ) : null}
    </div>
  );
};
