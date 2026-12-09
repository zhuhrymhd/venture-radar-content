/**
 * SourceLine: small muted source credit at the bottom of a slide.
 * Required on every data slide. Max 2 lines; throws if longer.
 */

import React from "react";
import { useCurrentFrame } from "remotion";
import { fontFamilies, fontWeights } from "../brand/tokens";
import { entranceStyle } from "../lib/motion";
import { useContentWidth } from "./SafeArea";
import { sizes } from "./sizes";
import { LineText } from "./text/LineText";
import { useFit } from "./text/useFit";
import { themes, type BaseProps } from "./theme";

export type SourceLineProps = BaseProps & {
  /** e.g. "Company announcement, 9 Dec 2026". */
  text: string;
  /** Default "Source: ". */
  prefix?: string;
  maxWidth?: number;
};

export const SourceLine: React.FC<SourceLineProps> = ({
  text,
  prefix = "Source: ",
  maxWidth,
  theme = "dark",
  delay = 0,
  static: isStatic,
}) => {
  const frame = useCurrentFrame();
  const contentWidth = useContentWidth();
  const full = `${prefix}${text}`;
  const fit = useFit({
    component: "SourceLine",
    text: full,
    fontFamily: fontFamilies.body,
    fontWeight: fontWeights.regular,
    maxWidth: maxWidth ?? contentWidth,
    maxLines: 2,
    maxSize: sizes.caption,
    minSize: sizes.caption,
  });
  if (!fit) return null;
  return (
    <div
      style={{
        fontFamily: fontFamilies.body,
        fontWeight: fontWeights.regular,
        fontSize: fit.fontSize,
        lineHeight: 1.3,
        color: themes[theme].muted,
        ...entranceStyle(frame, delay, isStatic),
      }}
    >
      {fit.lines.map((line, i) => (
        <div key={i} style={{ whiteSpace: "nowrap" }}>
          <LineText words={line} />
        </div>
      ))}
    </div>
  );
};
