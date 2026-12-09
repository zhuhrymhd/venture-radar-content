/**
 * Body: short Inter paragraph, max 3 lines (auto-fit 42 → 38px).
 * Same overflow rule as Headline: throws instead of overflowing.
 * Supports [[accent]] markup (rarely needed).
 */

import React from "react";
import { useCurrentFrame } from "remotion";
import { typeScale } from "../brand/tokens";
import { entranceStyle, motion } from "../lib/motion";
import { useContentWidth } from "./SafeArea";
import { LineText } from "./text/LineText";
import { useFit } from "./text/useFit";
import { themes, type BaseProps } from "./theme";

export type BodyProps = BaseProps & { text: string; maxWidth?: number; maxLines?: number };

export const Body: React.FC<BodyProps> = ({
  text,
  maxWidth,
  maxLines = 3,
  theme = "dark",
  delay = 0,
  static: isStatic,
}) => {
  const frame = useCurrentFrame();
  const contentWidth = useContentWidth();
  const b = typeScale.body;
  const roles = themes[theme];
  const fit = useFit({
    component: "Body",
    text,
    fontFamily: b.family,
    fontWeight: b.weight,
    maxWidth: maxWidth ?? contentWidth,
    maxLines,
    maxSize: b.max,
    minSize: b.min,
  });
  if (!fit) return null;
  return (
    <div
      style={{
        fontFamily: b.family,
        fontWeight: b.weight,
        fontSize: fit.fontSize,
        lineHeight: b.lineHeight,
        color: roles.body,
      }}
    >
      {fit.lines.map((line, i) => (
        <div key={i} style={{ whiteSpace: "nowrap", ...entranceStyle(frame, delay + i * motion.stagger, isStatic) }}>
          <LineText words={line} accentColor={roles.accent} />
        </div>
      ))}
    </div>
  );
};
