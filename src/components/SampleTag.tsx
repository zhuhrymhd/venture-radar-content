/**
 * SampleTag: "SAMPLE · FICTIONAL DATA" pill, top-right inside the safe zone,
 * on every slide of a post built from fictional sample data.
 *
 * On slides with the logo (first and last), it sits right-aligned just below
 * the logo row, so it never runs into the wordmark.
 *
 * Only for samples: SlideRenderer adds it when the post id starts with
 * "sample-" (every sample build uses that prefix), so a fictional post can
 * never render without it, and a real post never shows it. Static (no
 * animation): it must be readable on every frame, including the cover.
 */

import React from "react";
import { AbsoluteFill } from "remotion";
import { spacing, typeScale } from "../brand/tokens";
import { useSafeZone } from "./SafeArea";
import { sizes } from "./sizes";
import { themes, type Theme } from "./theme";

export const SAMPLE_TAG_TEXT = "Sample · Fictional data";

/** True for posts built from fictional sample data (ids "sample-…"). */
export const isSamplePost = (postId: string) => postId.startsWith("sample-");

/** Height of the Logo block (wordmark + 8px gap + subline, line height 1). */
const LOGO_BLOCK = sizes.logoWordmark + spacing.xxs + sizes.logoSubline;

export const SampleTag: React.FC<{ theme?: Theme; text?: string; belowLogo?: boolean }> = ({
  theme = "dark",
  text = SAMPLE_TAG_TEXT,
  belowLogo = false,
}) => {
  const safe = useSafeZone();
  const roles = themes[theme];
  const t = typeScale.label;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        data-sample-tag
        style={{
          position: "absolute",
          top: belowLogo ? safe.top + LOGO_BLOCK + spacing.sm : safe.top,
          right: safe.right,
          padding: `${Math.round(sizes.caption * 0.3)}px ${Math.round(sizes.caption * 0.6)}px`,
          background: roles.blockFill,
          color: roles.blockText,
          fontFamily: t.family,
          fontWeight: t.weight,
          fontSize: sizes.caption,
          lineHeight: t.lineHeight,
          letterSpacing: t.letterSpacing,
          textTransform: "uppercase",
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};
