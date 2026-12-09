/**
 * HighlightBlock: a phrase on a solid turquoise block with dark navy text,
 * tight padding, square corners. The block wipes in left → right, then the
 * text appears. Standalone, or as the last line under a Headline (`highlight`).
 *
 * size "subhead" (default): 44px serif semibold, like "It amplifies it." in the
 * reference. size "headline": headline size and weight (auto-fit 110 → 88px).
 */

import React from "react";
import { useCurrentFrame } from "remotion";
import { fontWeights, typeScale } from "../brand/tokens";
import { motion, progress } from "../lib/motion";
import { useContentWidth } from "./SafeArea";
import { sizes } from "./sizes";
import type { Word } from "./text/accent";
import { LineText } from "./text/LineText";
import { useFit } from "./text/useFit";
import { themes, type BaseProps } from "./theme";

export type HighlightSize = "subhead" | "headline";

export type HighlightBlockProps = BaseProps & {
  text: string;
  /** "subhead" (default, 44px) or "headline". */
  size?: HighlightSize;
  maxWidth?: number;
  /** Default 1. Each line gets its own block. */
  maxLines?: number;
  /** Fixed px size (e.g. to match a headline exactly). Overrides `size`. */
  fontSize?: number;
};

/** Typography per highlight size, from the type scale. */
export const highlightType = (size: HighlightSize) => {
  const h = typeScale.headline;
  return size === "headline"
    ? { family: h.family, weight: h.weight, max: h.max, min: h.min, lineHeight: h.lineHeight, letterSpacing: h.letterSpacing }
    : {
        family: h.family,
        weight: fontWeights.semibold,
        max: typeScale.subhead.size,
        min: typeScale.subhead.size,
        lineHeight: typeScale.subhead.lineHeight,
        letterSpacing: "0em",
      };
};

/** Renders already-wrapped highlight lines. Used by HighlightBlock and Headline. */
export const HighlightLines: React.FC<{
  lines: Word[][];
  fontSize: number;
  delay: number;
  isStatic?: boolean;
  theme: BaseProps["theme"];
  size?: HighlightSize;
}> = ({ lines, fontSize, delay, isStatic, theme = "dark", size = "subhead" }) => {
  const frame = useCurrentFrame();
  const roles = themes[theme];
  const h = highlightType(size);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: fontSize * 0.08 }}>
      {lines.map((line, i) => {
        const start = delay + i * motion.stagger;
        const wipe = isStatic ? 1 : progress(frame, start, motion.highlight.wipe);
        const textIn = isStatic ? 1 : progress(frame, start + motion.highlight.textDelay, motion.highlight.textDuration);
        return (
          <div
            key={i}
            style={{
              position: "relative",
              display: "inline-block",
              padding: `${sizes.blockPadY}em ${sizes.blockPadX}em`,
              fontFamily: h.family,
              fontWeight: h.weight,
              fontSize,
              lineHeight: h.lineHeight,
              letterSpacing: h.letterSpacing,
              whiteSpace: "nowrap",
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                backgroundColor: roles.blockFill,
                clipPath: `inset(0 ${((1 - wipe) * 100).toFixed(2)}% 0 0)`,
              }}
            />
            <span style={{ position: "relative", color: roles.blockText, opacity: textIn }}>
              <LineText words={line} />
            </span>
          </div>
        );
      })}
    </div>
  );
};

export const HighlightBlock: React.FC<HighlightBlockProps> = ({
  text,
  maxWidth,
  maxLines = 1,
  size = "subhead",
  fontSize,
  theme = "dark",
  delay = 0,
  static: isStatic,
}) => {
  const contentWidth = useContentWidth();
  const h = highlightType(size);
  const width = maxWidth ?? contentWidth;
  const fit = useFit({
    component: "HighlightBlock",
    text,
    fontFamily: h.family,
    fontWeight: h.weight,
    letterSpacing: h.letterSpacing,
    // Leave room for the block padding (measured at the max size, conservative).
    maxWidth: width - 2 * sizes.blockPadX * (fontSize ?? h.max),
    maxLines,
    maxSize: fontSize ?? h.max,
    minSize: fontSize ?? h.min,
  });
  if (!fit) return null;
  return (
    <HighlightLines lines={fit.lines} fontSize={fit.fontSize} delay={delay} isStatic={isStatic} theme={theme} size={size} />
  );
};
