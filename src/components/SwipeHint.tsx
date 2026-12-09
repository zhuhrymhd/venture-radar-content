/**
 * SwipeHint: subtle "Swipe →" for the bottom-right of slide 1.
 * The arrow nudges gently after the entrance (off when static).
 */

import React from "react";
import { useCurrentFrame } from "remotion";
import { typeScale } from "../brand/tokens";
import { entranceStyle, motion } from "../lib/motion";
import { sizes } from "./sizes";
import { themes, type BaseProps } from "./theme";

export type SwipeHintProps = BaseProps & { text?: string };

export const SwipeHint: React.FC<SwipeHintProps> = ({ text = "Swipe", theme = "dark", delay = 0, static: isStatic }) => {
  const frame = useCurrentFrame();
  const roles = themes[theme];
  const t = typeScale.label;
  const settled = frame - delay - motion.duration;
  const nudge =
    isStatic || settled < 0 ? 0 : motion.nudge.amplitude * Math.sin((settled / motion.nudge.period) * Math.PI * 2) ** 2;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        fontFamily: t.family,
        fontWeight: t.weight,
        fontSize: sizes.caption,
        letterSpacing: t.letterSpacing,
        textTransform: "uppercase",
        color: roles.muted,
        whiteSpace: "nowrap",
        ...entranceStyle(frame, delay, isStatic),
      }}
    >
      {text}
      <span style={{ color: roles.accent, display: "inline-block", transform: `translateX(${nudge.toFixed(2)}px)` }}>
        →
      </span>
    </div>
  );
};
