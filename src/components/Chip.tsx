/**
 * Chip (Tag): small pill for a sector or region, e.g. "AI", "Europe".
 */

import React from "react";
import { useCurrentFrame } from "remotion";
import { typeScale } from "../brand/tokens";
import { entranceStyle } from "../lib/motion";
import { sizes } from "./sizes";
import { themes, type BaseProps } from "./theme";

export type ChipProps = BaseProps & { text: string };

export const Chip: React.FC<ChipProps> = ({ text, theme = "dark", delay = 0, static: isStatic }) => {
  const frame = useCurrentFrame();
  const roles = themes[theme];
  const t = typeScale.label;
  if (text.length > 24) {
    throw new Error(`Chip text is too long: "${text}" (max 24 characters). Use a short sector or region.`);
  }
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "10px 22px",
        borderRadius: 999,
        border: `2px solid ${roles.chipBorder}`,
        backgroundColor: roles.chipFill,
        fontFamily: t.family,
        fontWeight: t.weight,
        fontSize: sizes.caption,
        letterSpacing: t.letterSpacing,
        textTransform: "uppercase",
        lineHeight: 1,
        color: roles.chipText,
        whiteSpace: "nowrap",
        ...entranceStyle(frame, delay, isStatic),
      }}
    >
      {text}
    </div>
  );
};

/** A row of chips with consistent spacing and a small stagger. */
export const ChipRow: React.FC<BaseProps & { items: string[] }> = ({ items, delay = 0, ...rest }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
    {items.map((item, i) => (
      <Chip key={item} text={item} delay={delay + i * 3} {...rest} />
    ))}
  </div>
);
