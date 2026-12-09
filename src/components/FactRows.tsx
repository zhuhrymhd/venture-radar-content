/**
 * FactRows: 2–5 label/value rows (Stage, Lead investor, Investors, HQ, Sector)
 * with thin dividers. Values: Inter, max 2 lines; throws if longer.
 */

import React from "react";
import { useCurrentFrame } from "remotion";
import { fontWeights, typeScale } from "../brand/tokens";
import { entranceStyle, motion } from "../lib/motion";
import { useContentWidth } from "./SafeArea";
import { sizes } from "./sizes";
import { LineText } from "./text/LineText";
import { useFit } from "./text/useFit";
import { themes, type BaseProps, type Theme } from "./theme";

export type FactRow = { label: string; value: string };

export type FactRowsProps = BaseProps & { rows: FactRow[]; maxWidth?: number };

const COLUMN_GAP = 24;

const Row: React.FC<{
  row: FactRow;
  width: number;
  theme: Theme;
  delay: number;
  isStatic?: boolean;
  last: boolean;
}> = ({ row, width, theme, delay, isStatic, last }) => {
  const frame = useCurrentFrame();
  const roles = themes[theme];
  const l = typeScale.label;
  const b = typeScale.body;
  const valueWidth = width - sizes.factLabelColumn - COLUMN_GAP;
  const labelFit = useFit({
    component: "FactRows label",
    text: row.label,
    fontFamily: l.family,
    fontWeight: l.weight,
    letterSpacing: l.letterSpacing,
    textTransform: "uppercase",
    maxWidth: sizes.factLabelColumn,
    maxLines: 1,
    maxSize: l.size,
    minSize: l.size,
  });
  const valueFit = useFit({
    component: "FactRows value",
    text: row.value,
    fontFamily: b.family,
    fontWeight: fontWeights.medium,
    maxWidth: valueWidth,
    maxLines: 2,
    maxSize: b.min,
    minSize: b.min,
  });
  if (!labelFit || !valueFit) return null;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "baseline",
        gap: COLUMN_GAP,
        padding: `${sizes.rowPadY}px 0`,
        borderTop: `2px solid ${roles.divider}`,
        borderBottom: last ? `2px solid ${roles.divider}` : undefined,
        ...entranceStyle(frame, delay, isStatic),
      }}
    >
      <div
        style={{
          width: sizes.factLabelColumn,
          flexShrink: 0,
          fontFamily: l.family,
          fontWeight: l.weight,
          fontSize: l.size,
          letterSpacing: l.letterSpacing,
          textTransform: "uppercase",
          color: roles.muted,
          whiteSpace: "nowrap",
        }}
      >
        {row.label}
      </div>
      <div
        style={{
          fontFamily: b.family,
          fontWeight: fontWeights.medium,
          fontSize: valueFit.fontSize,
          lineHeight: 1.25,
          color: roles.text,
        }}
      >
        {valueFit.lines.map((line, i) => (
          <div key={i} style={{ whiteSpace: "nowrap" }}>
            <LineText words={line} />
          </div>
        ))}
      </div>
    </div>
  );
};

export const FactRows: React.FC<FactRowsProps> = ({ rows, maxWidth, theme = "light", delay = 0, static: isStatic }) => {
  const contentWidth = useContentWidth();
  if (rows.length < 2 || rows.length > 5) {
    throw new Error(`FactRows needs 2–5 rows, got ${rows.length}.`);
  }
  const width = maxWidth ?? contentWidth;
  return (
    <div style={{ width }}>
      {rows.map((row, i) => (
        <Row
          key={`${row.label}-${i}`}
          row={row}
          width={width}
          theme={theme}
          delay={delay + i * motion.stagger}
          isStatic={isStatic}
          last={i === rows.length - 1}
        />
      ))}
    </div>
  );
};
