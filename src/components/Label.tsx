/**
 * Label: small uppercase kicker for the format name, e.g. "FUNDING ALERT".
 * Turquoise on dark, navy on light. One line; throws if it would overflow.
 */

import React from "react";
import { useCurrentFrame } from "remotion";
import { typeScale } from "../brand/tokens";
import { entranceStyle } from "../lib/motion";
import { useContentWidth } from "./SafeArea";
import { useFit } from "./text/useFit";
import { themes, type BaseProps } from "./theme";

export type LabelProps = BaseProps & { text: string; maxWidth?: number };

export const Label: React.FC<LabelProps> = ({ text, maxWidth, theme = "dark", delay = 0, static: isStatic }) => {
  const frame = useCurrentFrame();
  const contentWidth = useContentWidth();
  const t = typeScale.label;
  const fit = useFit({
    component: "Label",
    text,
    fontFamily: t.family,
    fontWeight: t.weight,
    letterSpacing: t.letterSpacing,
    textTransform: "uppercase",
    maxWidth: maxWidth ?? contentWidth,
    maxLines: 1,
    maxSize: t.size,
    minSize: t.size,
  });
  if (!fit) return null;
  return (
    <div
      style={{
        fontFamily: t.family,
        fontWeight: t.weight,
        fontSize: t.size,
        lineHeight: t.lineHeight,
        letterSpacing: t.letterSpacing,
        textTransform: "uppercase",
        color: themes[theme].label,
        whiteSpace: "nowrap",
        ...entranceStyle(frame, delay, isStatic),
      }}
    >
      {text}
    </div>
  );
};
